import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  documentId,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  startAfter,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
  type Query,
  type QueryDocumentSnapshot,
  type QuerySnapshot,
} from 'firebase/firestore';
import { createFirestoreError, db, handleFirestoreError, OperationType } from '@/src/services/firebase';
import {
  commitChunkedOps,
  mapCategoryDoc,
  mapCustomerDoc,
  mapCustomUnitDoc,
  mapIngredientDoc,
  mapIngredientPriceHistoryDoc,
  mapKitItemDoc,
  mapPaymentDoc,
  mapPaymentMethodDoc,
  mapProductDoc,
  mapRecipeItemDoc,
  mapSaleDoc,
  mapSaleItemDoc,
  type LedgerBatchOp,
  type LedgerCollectionKey,
} from '@/src/services/firestoreMappers';
import type {
  Customer,
  CustomerInput,
  CustomUnit,
  CustomUnitInput,
  Ingredient,
  IngredientInput,
  IngredientPriceHistoryEntry,
  KitItem,
  KitItemInput,
  KitPricingMode,
  Payment,
  PaymentInput,
  Product,
  ProductCategory,
  ProductCategoryInput,
  ProductInput,
  RecipeItem,
  RecipeItemInput,
  Sale,
  SaleInput,
  SaleItem,
  WorkspacePaymentMethod,
  WorkspacePaymentMethodInput,
} from '@/src/types/ledger';
import {
  FIRESTORE_MAX_PAGES,
  FIRESTORE_PAGE_SIZE,
  mergeCollectionPage,
  pruneCollectionItems,
  upsertCollectionItems,
} from '@/src/utils/collectionSync';
import type { ParsedWorkspaceBackup } from '@/src/utils/databaseRestore';
import {
  validateBulkIngredientPurchase,
  type IngredientPurchaseInput,
} from '@/src/utils/ingredientAnalytics';
import {
  addDaysISO,
  BLUEPRINT_LIMITS,
  buildCashSalePaymentNotes,
  calculateLineSubtotalCents,
  computeKitPricingSummary,
  computeRecipeCostSummary,
  DEFAULT_BASIC_UNITS,
  DEFAULT_CATEGORY_NAMES,
  DEFAULT_PAYMENT_METHODS,
  getTodayISODate,
  isValidMeasureUnit,
  normalizeCustomUnitCode,
  validateCategoryInput,
  validateCustomerInput,
  validateCustomUnitInput,
  validateIngredientInput,
  validateKitLines,
  validatePaymentInput,
  validatePaymentMethodInput,
  validateProductInput,
  validateRecipeLines,
  validateSaleInput,
} from '@/src/utils/ledger';

const RECENT_ACTIVITY_LIMIT = 100;

export interface LedgerMaps {
  products: Map<string, Product>;
  categories: Map<string, ProductCategory>;
  customUnits: Map<string, CustomUnit>;
  paymentMethods: Map<string, WorkspacePaymentMethod>;
  ingredients: Map<string, Ingredient>;
  ingredientPriceHistory: Map<string, IngredientPriceHistoryEntry>;
  recipeItems: Map<string, RecipeItem>;
  kitItems: Map<string, KitItem>;
  customers: Map<string, Customer>;
  sales: Map<string, Sale>;
  saleItems: Map<string, SaleItem>;
  payments: Map<string, Payment>;
}

export interface LedgerEmitters {
  products: () => void;
  categories: () => void;
  customUnits: () => void;
  paymentMethods: () => void;
  ingredients: () => void;
  ingredientPriceHistory: () => void;
  recipeItems: () => void;
  kitItems: () => void;
  customers: () => void;
  sales: () => void;
  saleItems: () => void;
  payments: () => void;
}

export interface LedgerSessionCtx {
  uid: string;
  workspaceId: string;
  maps: LedgerMaps;
  emitters: LedgerEmitters;
}

export function createEmptyLedgerMaps(): LedgerMaps {
  return {
    products: new Map(),
    categories: new Map(),
    customUnits: new Map(),
    paymentMethods: new Map(),
    ingredients: new Map(),
    ingredientPriceHistory: new Map(),
    recipeItems: new Map(),
    kitItems: new Map(),
    customers: new Map(),
    sales: new Map(),
    saleItems: new Map(),
    payments: new Map(),
  };
}

export function subscribeWorkspaceCollections(params: {
  workspaceId: string;
  maps: LedgerMaps;
  emitters: LedgerEmitters;
  cursorsMap: Map<string, QueryDocumentSnapshot<DocumentData>>;
  isStale: () => boolean;
  onCollectionLoaded: (key: LedgerCollectionKey) => void;
  onTailSyncDelta: (delta: number) => void;
  onTruncatedHistory: (truncated: boolean) => void;
  onError: (err: Error) => void;
}): () => void {
  const basePath = `workspaces/${params.workspaceId}`;
  let cancelled = false;

  function setupPagedSubscription<T extends { id: string }>(opts: {
    collectionName: LedgerCollectionKey;
    recentOrderField: 'updatedAt' | 'createdAt';
    map: Map<string, T>;
    mapper: (d: QueryDocumentSnapshot<DocumentData>) => T;
    emit: () => void;
    autoPaginate?: boolean;
  }): () => void {
    const colRef = collection(db, basePath, opts.collectionName);
    const qPage1 = query(colRef, orderBy(documentId()), limit(FIRESTORE_PAGE_SIZE));
    const qRecent = query(colRef, orderBy(opts.recentOrderField, 'desc'), limit(RECENT_ACTIVITY_LIMIT));

    let page1Ids = new Set<string>();
    let page1Loaded = false;
    let tailLoaded = false;
    let tailLoading = false;
    let retriedPermission = false;
    let retriedTransient = false;
    let retryTimeoutId: number | null = null;
    let unsubPage1: (() => void) | null = null;
    let unsubRecent: (() => void) | null = null;

    function clearSubs() {
      if (unsubPage1) {
        unsubPage1();
        unsubPage1 = null;
      }
      if (unsubRecent) {
        unsubRecent();
        unsubRecent = null;
      }
    }

    function handleSubscriptionError(err: unknown) {
      if (cancelled || params.isStale()) return;
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (code === 'permission-denied' && !retriedPermission) {
        retriedPermission = true;
        clearSubs();
        retryTimeoutId = window.setTimeout(() => {
          retryTimeoutId = null;
          if (!cancelled && !params.isStale()) {
            attachSubs();
          }
        }, 1800);
        return;
      }
      if (
        (code === 'unavailable' || code === 'aborted' || code === 'deadline-exceeded') &&
        !retriedTransient
      ) {
        retriedTransient = true;
        clearSubs();
        retryTimeoutId = window.setTimeout(() => {
          retryTimeoutId = null;
          if (!cancelled && !params.isStale()) {
            attachSubs();
          }
        }, 2000);
        return;
      }
      params.onError(createFirestoreError(err, OperationType.LIST, `${basePath}/${opts.collectionName}`));
    }

    async function paginateRemainingPages(initialCursor: QueryDocumentSnapshot<DocumentData>) {
      if (tailLoading || tailLoaded || cancelled || params.isStale()) return;
      tailLoading = true;
      params.onTailSyncDelta(1);

      let cursor: QueryDocumentSnapshot<DocumentData> | null = initialCursor;
      let pageCount = 1;
      try {
        while (cursor && pageCount < FIRESTORE_MAX_PAGES) {
          pageCount += 1;
          const nextQuery: Query<DocumentData> = query(
            colRef,
            orderBy(documentId()),
            startAfter(cursor),
            limit(FIRESTORE_PAGE_SIZE)
          );
          const nextSnap: QuerySnapshot<DocumentData> = await getDocs(nextQuery);
          if (cancelled || params.isStale()) return;

          const mapped = nextSnap.docs.map(opts.mapper);
          upsertCollectionItems(opts.map, mapped);
          opts.emit();

          if (nextSnap.docs.length < FIRESTORE_PAGE_SIZE) {
            break;
          }
          cursor = nextSnap.docs[nextSnap.docs.length - 1];
        }
        tailLoaded = true;
      } catch (err) {
        if (!cancelled && !params.isStale()) {
          params.onError(createFirestoreError(err, OperationType.LIST, `${basePath}/${opts.collectionName}`));
        }
      } finally {
        tailLoading = false;
        if (!cancelled && !params.isStale()) {
          params.onTailSyncDelta(-1);
        }
      }
    }

    function attachRecentSub() {
      if (unsubRecent) return;
      unsubRecent = onSnapshot(
        qRecent,
        (snap) => {
          if (cancelled || params.isStale()) return;
          const mapped = snap.docs.map(opts.mapper);
          upsertCollectionItems(opts.map, mapped);
          if (page1Loaded) {
            opts.emit();
          }
        },
        handleSubscriptionError
      );
    }

    function attachSubs() {
      clearSubs();
      unsubPage1 = onSnapshot(
        qPage1,
        (snap) => {
          if (cancelled || params.isStale()) return;
          const mapped = snap.docs.map(opts.mapper);
          page1Ids = mergeCollectionPage(opts.map, mapped, page1Ids);
          page1Loaded = true;
          opts.emit();
          params.onCollectionLoaded(opts.collectionName);

          if (snap.docs.length === FIRESTORE_PAGE_SIZE) {
            attachRecentSub();
            if (opts.autoPaginate !== false) {
              if (!tailLoaded && !tailLoading) {
                void paginateRemainingPages(snap.docs[snap.docs.length - 1]);
              }
            } else {
              params.cursorsMap.set(opts.collectionName, snap.docs[snap.docs.length - 1]);
              params.onTruncatedHistory(true);
            }
          }
        },
        handleSubscriptionError
      );
    }

    attachSubs();

    return () => {
      if (retryTimeoutId !== null) {
        window.clearTimeout(retryTimeoutId);
        retryTimeoutId = null;
      }
      clearSubs();
    };
  }

  const unsubs = [
    setupPagedSubscription({
      collectionName: 'products',
      recentOrderField: 'updatedAt',
      map: params.maps.products,
      mapper: mapProductDoc,
      emit: params.emitters.products,
    }),
    setupPagedSubscription({
      collectionName: 'categories',
      recentOrderField: 'updatedAt',
      map: params.maps.categories,
      mapper: mapCategoryDoc,
      emit: params.emitters.categories,
    }),
    setupPagedSubscription({
      collectionName: 'customUnits',
      recentOrderField: 'updatedAt',
      map: params.maps.customUnits,
      mapper: mapCustomUnitDoc,
      emit: params.emitters.customUnits,
    }),
    setupPagedSubscription({
      collectionName: 'paymentMethods',
      recentOrderField: 'updatedAt',
      map: params.maps.paymentMethods,
      mapper: mapPaymentMethodDoc,
      emit: params.emitters.paymentMethods,
    }),
    setupPagedSubscription({
      collectionName: 'ingredients',
      recentOrderField: 'updatedAt',
      map: params.maps.ingredients,
      mapper: mapIngredientDoc,
      emit: params.emitters.ingredients,
    }),
    setupPagedSubscription({
      collectionName: 'recipeItems',
      recentOrderField: 'updatedAt',
      map: params.maps.recipeItems,
      mapper: mapRecipeItemDoc,
      emit: params.emitters.recipeItems,
    }),
    setupPagedSubscription({
      collectionName: 'kitItems',
      recentOrderField: 'updatedAt',
      map: params.maps.kitItems,
      mapper: mapKitItemDoc,
      emit: params.emitters.kitItems,
    }),
    setupPagedSubscription({
      collectionName: 'customers',
      recentOrderField: 'updatedAt',
      map: params.maps.customers,
      mapper: mapCustomerDoc,
      emit: params.emitters.customers,
    }),
    setupPagedSubscription({
      collectionName: 'sales',
      recentOrderField: 'updatedAt',
      map: params.maps.sales,
      mapper: mapSaleDoc,
      emit: params.emitters.sales,
      autoPaginate: false,
    }),
    setupPagedSubscription({
      collectionName: 'saleItems',
      recentOrderField: 'createdAt',
      map: params.maps.saleItems,
      mapper: mapSaleItemDoc,
      emit: params.emitters.saleItems,
      autoPaginate: false,
    }),
    setupPagedSubscription({
      collectionName: 'payments',
      recentOrderField: 'createdAt',
      map: params.maps.payments,
      mapper: mapPaymentDoc,
      emit: params.emitters.payments,
      autoPaginate: false,
    }),
  ];

  return () => {
    cancelled = true;
    for (const unsub of unsubs) {
      unsub();
    }
  };
}

export async function fetchAllLedgerMaps(workspaceId: string): Promise<LedgerMaps> {
  const basePath = `workspaces/${workspaceId}`;

  async function fetchAllPagesFor<T extends { id: string }>(
    collectionName: LedgerCollectionKey,
    mapper: (d: QueryDocumentSnapshot<DocumentData>) => T
  ): Promise<Map<string, T>> {
    const nextMap = new Map<string, T>();
    const colRef = collection(db, basePath, collectionName);
    let cursor: QueryDocumentSnapshot<DocumentData> | null = null;
    for (let page = 0; page < FIRESTORE_MAX_PAGES; page += 1) {
      const pagedQuery: Query<DocumentData> = cursor
        ? query(colRef, orderBy(documentId()), startAfter(cursor), limit(FIRESTORE_PAGE_SIZE))
        : query(colRef, orderBy(documentId()), limit(FIRESTORE_PAGE_SIZE));
      const snap: QuerySnapshot<DocumentData> = await getDocs(pagedQuery);
      for (const d of snap.docs) {
        const item = mapper(d);
        nextMap.set(item.id, item);
      }
      if (snap.docs.length < FIRESTORE_PAGE_SIZE) {
        break;
      }
      cursor = snap.docs[snap.docs.length - 1];
    }
    return nextMap;
  }

  try {
    const [
      products,
      categories,
      customUnits,
      paymentMethods,
      ingredients,
      ingredientPriceHistory,
      recipeItems,
      kitItems,
      customers,
      sales,
      saleItems,
      payments,
    ] = await Promise.all([
      fetchAllPagesFor('products', mapProductDoc),
      fetchAllPagesFor('categories', mapCategoryDoc),
      fetchAllPagesFor('customUnits', mapCustomUnitDoc),
      fetchAllPagesFor('paymentMethods', mapPaymentMethodDoc),
      fetchAllPagesFor('ingredients', mapIngredientDoc),
      fetchAllPagesFor('ingredientPriceHistory', mapIngredientPriceHistoryDoc),
      fetchAllPagesFor('recipeItems', mapRecipeItemDoc),
      fetchAllPagesFor('kitItems', mapKitItemDoc),
      fetchAllPagesFor('customers', mapCustomerDoc),
      fetchAllPagesFor('sales', mapSaleDoc),
      fetchAllPagesFor('saleItems', mapSaleItemDoc),
      fetchAllPagesFor('payments', mapPaymentDoc),
    ]);

    return {
      products,
      categories,
      customUnits,
      paymentMethods,
      ingredients,
      ingredientPriceHistory,
      recipeItems,
      kitItems,
      customers,
      sales,
      saleItems,
      payments,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `${basePath}/full-history`);
  }
}

export async function fetchIngredientPriceHistoryEntries(
  workspaceId: string,
  ingredientId?: string
): Promise<IngredientPriceHistoryEntry[]> {
  const basePath = `workspaces/${workspaceId}`;
  try {
    if (ingredientId) {
      const histQuery = query(
        collection(db, basePath, 'ingredientPriceHistory'),
        where('ingredientId', '==', ingredientId)
      );
      const snap = await getDocs(histQuery);
      return snap.docs.map(mapIngredientPriceHistoryDoc);
    }

    const entries: IngredientPriceHistoryEntry[] = [];
    let cursor: QueryDocumentSnapshot<DocumentData> | null = null;
    while (true) {
      const pagedQuery: Query<DocumentData> = cursor
        ? query(
            collection(db, basePath, 'ingredientPriceHistory'),
            orderBy(documentId()),
            startAfter(cursor),
            limit(FIRESTORE_PAGE_SIZE)
          )
        : query(
            collection(db, basePath, 'ingredientPriceHistory'),
            orderBy(documentId()),
            limit(FIRESTORE_PAGE_SIZE)
          );
      const snap: QuerySnapshot<DocumentData> = await getDocs(pagedQuery);
      entries.push(...snap.docs.map(mapIngredientPriceHistoryDoc));
      if (snap.docs.length < FIRESTORE_PAGE_SIZE) break;
      cursor = snap.docs[snap.docs.length - 1];
    }
    return entries;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `${basePath}/ingredientPriceHistory`);
  }
}

async function loadOlderCollectionPage<T extends { id: string }>(
  basePath: string,
  name: LedgerCollectionKey,
  map: Map<string, T>,
  mapper: (d: QueryDocumentSnapshot<DocumentData>) => T,
  emit: () => void,
  cursorsMap: Map<string, QueryDocumentSnapshot<DocumentData>>
): Promise<void> {
  const cursor = cursorsMap.get(name);
  if (!cursor) return;

  const nextQuery: Query<DocumentData> = query(
    collection(db, basePath, name),
    orderBy(documentId()),
    startAfter(cursor),
    limit(FIRESTORE_PAGE_SIZE)
  );
  const nextSnap: QuerySnapshot<DocumentData> = await getDocs(nextQuery);
  const mapped = nextSnap.docs.map(mapper);
  upsertCollectionItems(map, mapped);
  emit();

  if (nextSnap.docs.length < FIRESTORE_PAGE_SIZE) {
    cursorsMap.delete(name);
  } else {
    cursorsMap.set(name, nextSnap.docs[nextSnap.docs.length - 1]);
  }
}

export async function loadOlderPagedHistory(
  workspaceId: string,
  maps: LedgerMaps,
  emitters: Pick<LedgerEmitters, 'sales' | 'saleItems' | 'payments'>,
  cursorsMap: Map<string, QueryDocumentSnapshot<DocumentData>>
): Promise<boolean> {
  const basePath = `workspaces/${workspaceId}`;

  await loadOlderCollectionPage(basePath, 'sales', maps.sales, mapSaleDoc, emitters.sales, cursorsMap);
  await loadOlderCollectionPage(basePath, 'saleItems', maps.saleItems, mapSaleItemDoc, emitters.saleItems, cursorsMap);
  await loadOlderCollectionPage(basePath, 'payments', maps.payments, mapPaymentDoc, emitters.payments, cursorsMap);

  return cursorsMap.size > 0;
}

export function collectAffectedKitUpdates(
  maps: LedgerMaps,
  nextProductsMap: Map<string, Product>,
  changedComponentIds: Set<string>,
  basePath: string,
  now: number,
  overrideKitItems?: KitItem[],
  overrideRecipeItems?: RecipeItem[],
  overrideIngredientsMap?: Map<string, Ingredient>,
  initialKitsToRecalc?: Set<string>,
  overrideCustomUnits?: CustomUnit[]
): {
  ops: LedgerBatchOp[];
  updatedKitProducts: Product[];
  updatedKitItems: KitItem[];
} {
  const ops: LedgerBatchOp[] = [];
  const updatedKitItemsById = new Map<string, KitItem>();
  const updatedKitOpsById = new Map<string, LedgerBatchOp>();
  const updatedKitProductsById = new Map<string, Product>();

  const initialKits = initialKitsToRecalc ?? new Set<string>();
  if (changedComponentIds.size === 0 && initialKits.size === 0) {
    return { ops, updatedKitProducts: [], updatedKitItems: [] };
  }

  const allKitItems = overrideKitItems ?? Array.from(maps.kitItems.values());
  const allRecipeItems = overrideRecipeItems ?? Array.from(maps.recipeItems.values());
  const activeIngredientsMap = overrideIngredientsMap ?? maps.ingredients;
  const activeCustomUnits = overrideCustomUnits ?? Array.from(maps.customUnits.values());

  const kitLinesByKitId = new Map<string, KitItem[]>();
  const kitItemsByComponentId = new Map<string, KitItem[]>();
  for (const item of allKitItems) {
    const byKit = kitLinesByKitId.get(item.kitProductId);
    if (byKit) byKit.push(item);
    else kitLinesByKitId.set(item.kitProductId, [item]);

    const byComp = kitItemsByComponentId.get(item.componentProductId);
    if (byComp) byComp.push(item);
    else kitItemsByComponentId.set(item.componentProductId, [item]);
  }

  const recipeLinesByProductId = new Map<string, RecipeItem[]>();
  for (const rec of allRecipeItems) {
    const list = recipeLinesByProductId.get(rec.productId);
    if (list) list.push(rec);
    else recipeLinesByProductId.set(rec.productId, [rec]);
  }

  const queue: string[] = Array.from(changedComponentIds);
  const recalcCountByKit = new Map<string, number>();

  function recalculateKit(kitId: string) {
    const count = recalcCountByKit.get(kitId) ?? 0;
    if (count >= 25) return;

    const kitProd = nextProductsMap.get(kitId);
    if (!kitProd || !kitProd.isKit) return;

    const kitLines = kitLinesByKitId.get(kitId);
    if (!kitLines || kitLines.length === 0) return;

    const kitRecipeLines = recipeLinesByProductId.get(kitId) ?? [];
    const summary = computeKitPricingSummary(
      kitLines,
      nextProductsMap,
      kitProd.kitPricingMode ?? 'sum',
      kitRecipeLines,
      activeIngredientsMap,
      activeCustomUnits
    );
    const costChanged = summary.costPriceCents !== kitProd.costPriceCents;
    if (!costChanged) return;

    recalcCountByKit.set(kitId, count + 1);

    updatedKitOpsById.set(kitId, {
      kind: 'update',
      ref: doc(db, basePath, 'products', kitId),
      data: {
        costPriceCents: summary.costPriceCents !== undefined ? summary.costPriceCents : deleteField(),
        updatedAt: serverTimestamp(),
      },
    });

    const nextKitProd: Product = {
      ...kitProd,
      updatedAtMs: now,
    };
    if (summary.costPriceCents !== undefined) {
      nextKitProd.costPriceCents = summary.costPriceCents;
    } else {
      delete nextKitProd.costPriceCents;
    }

    nextProductsMap.set(kitId, nextKitProd);
    updatedKitProductsById.set(kitId, nextKitProd);
    queue.push(kitId);
  }

  for (const kitId of initialKits) {
    recalculateKit(kitId);
  }

  let steps = 0;
  while (queue.length > 0 && steps < 500) {
    steps += 1;
    const changedId = queue.shift()!;
    const comp = nextProductsMap.get(changedId);
    const parentItems = kitItemsByComponentId.get(changedId);
    if (!parentItems || parentItems.length === 0) continue;
    const directParentKitIds = new Set<string>();

    for (const item of parentItems) {
      directParentKitIds.add(item.kitProductId);

      if (comp && !updatedKitItemsById.has(item.id)) {
        const nextNameSnap = comp.name.slice(0, BLUEPRINT_LIMITS.PRODUCT_NAME_MAX);
        const nextUnitSnap = comp.unit.slice(0, BLUEPRINT_LIMITS.PRODUCT_UNIT_MAX);
        if (nextNameSnap !== item.componentProductNameSnapshot || nextUnitSnap !== item.componentUnitSnapshot) {
          ops.push({
            kind: 'update',
            ref: doc(db, basePath, 'kitItems', item.id),
            data: {
              componentProductNameSnapshot: nextNameSnap,
              componentUnitSnapshot: nextUnitSnap,
              updatedAt: serverTimestamp(),
            },
          });
          updatedKitItemsById.set(item.id, {
            ...item,
            componentProductNameSnapshot: nextNameSnap,
            componentUnitSnapshot: nextUnitSnap,
            updatedAtMs: now,
          });
        }
      }
    }

    for (const kitId of directParentKitIds) {
      recalculateKit(kitId);
    }
  }

  ops.push(...updatedKitOpsById.values());

  return {
    ops,
    updatedKitProducts: Array.from(updatedKitProductsById.values()),
    updatedKitItems: Array.from(updatedKitItemsById.values()),
  };
}

export async function syncWorkspaceKitCosts(
  workspaceId: string,
  maps: LedgerMaps,
  emitProducts: () => void
): Promise<void> {
  const allKitItems = Array.from(maps.kitItems.values());
  if (allKitItems.length === 0) return;

  const kitProducts = Array.from(maps.products.values()).filter((p) => p.isKit);
  if (kitProducts.length === 0) return;

  const kitLinesByKitId = new Map<string, KitItem[]>();
  for (const item of allKitItems) {
    const list = kitLinesByKitId.get(item.kitProductId);
    if (list) list.push(item);
    else kitLinesByKitId.set(item.kitProductId, [item]);
  }

  const recipeLinesByProductId = new Map<string, RecipeItem[]>();
  for (const rec of maps.recipeItems.values()) {
    const list = recipeLinesByProductId.get(rec.productId);
    if (list) list.push(rec);
    else recipeLinesByProductId.set(rec.productId, [rec]);
  }

  const activeCustomUnits = Array.from(maps.customUnits.values());
  const updatesToApply: Array<{ kitId: string; newCostPriceCents?: number }> = [];

  for (const kitProd of kitProducts) {
    const kitLines = kitLinesByKitId.get(kitProd.id);
    if (!kitLines || kitLines.length === 0) continue;
    const kitRecipeLines = recipeLinesByProductId.get(kitProd.id) ?? [];
    const summary = computeKitPricingSummary(
      kitLines,
      maps.products,
      kitProd.kitPricingMode ?? 'sum',
      kitRecipeLines,
      maps.ingredients,
      activeCustomUnits
    );
    if (summary.costPriceCents !== kitProd.costPriceCents) {
      updatesToApply.push({ kitId: kitProd.id, newCostPriceCents: summary.costPriceCents });
    }
  }

  if (updatesToApply.length === 0) return;

  for (const update of updatesToApply) {
    const existing = maps.products.get(update.kitId);
    if (existing) {
      maps.products.set(update.kitId, {
        ...existing,
        costPriceCents: update.newCostPriceCents,
      });
    }
  }
  emitProducts();

  const basePath = `workspaces/${workspaceId}`;
  const ops: LedgerBatchOp[] = updatesToApply.map((u) => ({
    kind: 'update',
    ref: doc(db, basePath, 'products', u.kitId),
    data: {
      costPriceCents: u.newCostPriceCents !== undefined ? u.newCostPriceCents : deleteField(),
      updatedAt: serverTimestamp(),
    },
  }));

  await commitChunkedOps(ops);
}

export async function createCustomUnitRecord(
  ctx: LedgerSessionCtx,
  input: CustomUnitInput
): Promise<CustomUnit> {
  const check = validateCustomUnitInput(input, Array.from(ctx.maps.customUnits.values()));
  if (!check.valid) throw new Error(check.errors[0]);

  const basePath = `workspaces/${ctx.workspaceId}`;
  const ref = doc(collection(db, basePath, 'customUnits'));
  try {
    const docPayload: Record<string, unknown> = {
      ownerId: ctx.uid,
      code: check.sanitized.code,
      label: check.sanitized.label,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (typeof check.sanitized.conversionQuantity === 'number' && check.sanitized.conversionBaseUnit) {
      docPayload.conversionQuantity = check.sanitized.conversionQuantity;
      docPayload.conversionBaseUnit = check.sanitized.conversionBaseUnit;
    }
    await setDoc(ref, docPayload);
    const now = Date.now();
    const created: CustomUnit = {
      id: ref.id,
      ownerId: ctx.uid,
      code: check.sanitized.code,
      label: check.sanitized.label,
      createdAtMs: now,
      updatedAtMs: now,
    };
    if (typeof check.sanitized.conversionQuantity === 'number' && check.sanitized.conversionBaseUnit) {
      created.conversionQuantity = check.sanitized.conversionQuantity;
      created.conversionBaseUnit = check.sanitized.conversionBaseUnit;
    }
    ctx.maps.customUnits.set(ref.id, created);
    ctx.emitters.customUnits();
    return created;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${basePath}/customUnits/${ref.id}`);
  }
}

export async function updateCustomUnitRecord(
  ctx: LedgerSessionCtx,
  unitId: string,
  input: CustomUnitInput
): Promise<void> {
  const existing = ctx.maps.customUnits.get(unitId);
  if (!existing) throw new Error('Unidade personalizada não encontrada.');

  const check = validateCustomUnitInput(input, Array.from(ctx.maps.customUnits.values()), unitId);
  if (!check.valid) throw new Error(check.errors[0]);

  const basePath = `workspaces/${ctx.workspaceId}`;
  const oldCodeLower = existing.code.trim().toLowerCase();
  const newCode = check.sanitized.code;
  const codeChanged = oldCodeLower !== newCode.trim().toLowerCase();
  const conversionChanged =
    existing.conversionQuantity !== check.sanitized.conversionQuantity ||
    (existing.conversionBaseUnit ?? undefined) !== (check.sanitized.conversionBaseUnit ?? undefined);
  const now = Date.now();

  const unitUpdateData: Record<string, unknown> = {
    code: newCode,
    label: check.sanitized.label,
    updatedAt: serverTimestamp(),
  };
  if (typeof check.sanitized.conversionQuantity === 'number' && check.sanitized.conversionBaseUnit) {
    unitUpdateData.conversionQuantity = check.sanitized.conversionQuantity;
    unitUpdateData.conversionBaseUnit = check.sanitized.conversionBaseUnit;
  } else {
    unitUpdateData.conversionQuantity = deleteField();
    unitUpdateData.conversionBaseUnit = deleteField();
  }

  const ops: LedgerBatchOp[] = [
    {
      kind: 'update',
      ref: doc(db, basePath, 'customUnits', unitId),
      data: unitUpdateData,
    },
  ];

  const updatedMainUnit: CustomUnit = {
    ...existing,
    code: newCode,
    label: check.sanitized.label,
    updatedAtMs: now,
  };
  if (typeof check.sanitized.conversionQuantity === 'number' && check.sanitized.conversionBaseUnit) {
    updatedMainUnit.conversionQuantity = check.sanitized.conversionQuantity;
    updatedMainUnit.conversionBaseUnit = check.sanitized.conversionBaseUnit;
  } else {
    delete updatedMainUnit.conversionQuantity;
    delete updatedMainUnit.conversionBaseUnit;
  }

  const nextCustomUnitsMap = new Map(ctx.maps.customUnits);
  nextCustomUnitsMap.set(unitId, updatedMainUnit);

  const updatedCustomUnitsLocal: CustomUnit[] = [];
  const updatedProductsMap = new Map<string, Product>();
  const updatedIngredientsLocal: Ingredient[] = [];
  const updatedRecipesMap = new Map<string, RecipeItem>();
  const updatedKitItemsMap = new Map<string, KitItem>();
  const nextProductsMap = new Map(ctx.maps.products);

  if (codeChanged) {
    for (const cu of ctx.maps.customUnits.values()) {
      if (
        cu.id !== unitId &&
        typeof cu.conversionQuantity === 'number' &&
        cu.conversionQuantity > 0 &&
        cu.conversionBaseUnit &&
        cu.conversionBaseUnit.trim().toLowerCase() === oldCodeLower
      ) {
        ops.push({
          kind: 'update',
          ref: doc(db, basePath, 'customUnits', cu.id),
          data: {
            code: cu.code,
            label: cu.label,
            conversionQuantity: cu.conversionQuantity,
            conversionBaseUnit: newCode,
            updatedAt: serverTimestamp(),
          },
        });
        const nextChildUnit: CustomUnit = { ...cu, conversionBaseUnit: newCode, updatedAtMs: now };
        updatedCustomUnitsLocal.push(nextChildUnit);
        nextCustomUnitsMap.set(cu.id, nextChildUnit);
      }
    }
    for (const prod of ctx.maps.products.values()) {
      if (prod.unit.trim().toLowerCase() === oldCodeLower) {
        const nextProd: Product = { ...prod, unit: newCode, updatedAtMs: now };
        ops.push({
          kind: 'update',
          ref: doc(db, basePath, 'products', prod.id),
          data: { unit: newCode, updatedAt: serverTimestamp() },
        });
        nextProductsMap.set(prod.id, nextProd);
        updatedProductsMap.set(prod.id, nextProd);
      }
    }
    for (const ing of ctx.maps.ingredients.values()) {
      if (ing.unit.trim().toLowerCase() === oldCodeLower) {
        ops.push({
          kind: 'update',
          ref: doc(db, basePath, 'ingredients', ing.id),
          data: {
            name: ing.name,
            unit: newCode,
            packageQuantity: ing.packageQuantity,
            packagePriceCents: ing.packagePriceCents,
            notes: ing.notes,
            updatedAt: serverTimestamp(),
          },
        });
        updatedIngredientsLocal.push({ ...ing, unit: newCode, updatedAtMs: now });
      }
    }
    for (const rec of ctx.maps.recipeItems.values()) {
      if (rec.unit.trim().toLowerCase() === oldCodeLower) {
        const nextRec: RecipeItem = { ...rec, unit: newCode, updatedAtMs: now };
        ops.push({
          kind: 'update',
          ref: doc(db, basePath, 'recipeItems', rec.id),
          data: {
            ingredientId: rec.ingredientId,
            ingredientNameSnapshot: rec.ingredientNameSnapshot,
            quantity: rec.quantity,
            unit: newCode,
            updatedAt: serverTimestamp(),
          },
        });
        updatedRecipesMap.set(rec.id, nextRec);
      }
    }
    for (const ki of ctx.maps.kitItems.values()) {
      if (ki.componentUnitSnapshot.trim().toLowerCase() === oldCodeLower) {
        const nextKi: KitItem = { ...ki, componentUnitSnapshot: newCode, updatedAtMs: now };
        ops.push({
          kind: 'update',
          ref: doc(db, basePath, 'kitItems', ki.id),
          data: {
            componentProductId: ki.componentProductId,
            componentProductNameSnapshot: ki.componentProductNameSnapshot,
            componentUnitSnapshot: newCode,
            quantity: ki.quantity,
            updatedAt: serverTimestamp(),
          },
        });
        updatedKitItemsMap.set(ki.id, nextKi);
      }
    }
  }

  let kitCascade: ReturnType<typeof collectAffectedKitUpdates> = {
    ops: [],
    updatedKitProducts: [],
    updatedKitItems: [],
  };

  if (conversionChanged || codeChanged) {
    const nextCustomUnitsList = Array.from(nextCustomUnitsMap.values());
    const nextRecipeItemsList = Array.from(ctx.maps.recipeItems.values()).map(
      (rec) => updatedRecipesMap.get(rec.id) ?? rec
    );
    const nextKitItemsList = Array.from(ctx.maps.kitItems.values()).map(
      (ki) => updatedKitItemsMap.get(ki.id) ?? ki
    );
    const nextIngredientsMap = new Map(ctx.maps.ingredients);
    for (const ing of updatedIngredientsLocal) {
      nextIngredientsMap.set(ing.id, ing);
    }

    const recipeLinesByProductId = new Map<string, RecipeItem[]>();
    for (const rec of nextRecipeItemsList) {
      const list = recipeLinesByProductId.get(rec.productId);
      if (list) list.push(rec);
      else recipeLinesByProductId.set(rec.productId, [rec]);
    }

    const changedNonKitProductIds = new Set<string>(updatedProductsMap.keys());
    const initialKitsToRecalc = new Set<string>();

    for (const prod of nextProductsMap.values()) {
      if (prod.isKit) {
        if (conversionChanged) {
          initialKitsToRecalc.add(prod.id);
        }
        continue;
      }
      const prodRecipes = recipeLinesByProductId.get(prod.id);
      if (!prodRecipes || prodRecipes.length === 0) continue;

      const summary = computeRecipeCostSummary(
        prodRecipes,
        nextIngredientsMap,
        prod.recipeYield ?? 1,
        nextCustomUnitsList
      );
      if (
        !summary.hasIncompatibleUnits &&
        summary.missingIngredientsCount === 0 &&
        summary.unitCostCents !== prod.costPriceCents
      ) {
        const productUpdateData: Record<string, unknown> = {
          costPriceCents: summary.unitCostCents,
          updatedAt: serverTimestamp(),
        };
        if (updatedProductsMap.has(prod.id)) {
          productUpdateData.unit = newCode;
        }
        ops.push({
          kind: 'update',
          ref: doc(db, basePath, 'products', prod.id),
          data: productUpdateData,
        });
        const nextProd: Product = {
          ...prod,
          costPriceCents: summary.unitCostCents,
          updatedAtMs: now,
        };
        nextProductsMap.set(prod.id, nextProd);
        updatedProductsMap.set(prod.id, nextProd);
        changedNonKitProductIds.add(prod.id);
      }
    }

    kitCascade = collectAffectedKitUpdates(
      ctx.maps,
      nextProductsMap,
      changedNonKitProductIds,
      basePath,
      now,
      nextKitItemsList,
      nextRecipeItemsList,
      nextIngredientsMap,
      initialKitsToRecalc,
      nextCustomUnitsList
    );
    ops.push(...kitCascade.ops);
  }

  const finalOps: LedgerBatchOp[] = [];
  const seenUpdatePaths = new Set<string>();
  for (let i = ops.length - 1; i >= 0; i -= 1) {
    const op = ops[i];
    if (op.kind === 'update') {
      if (seenUpdatePaths.has(op.ref.path)) continue;
      seenUpdatePaths.add(op.ref.path);
    }
    finalOps.unshift(op);
  }

  try {
    await commitChunkedOps(finalOps);
    ctx.maps.customUnits.set(unitId, updatedMainUnit);
    for (const cu of updatedCustomUnitsLocal) ctx.maps.customUnits.set(cu.id, cu);
    for (const p of updatedProductsMap.values()) ctx.maps.products.set(p.id, p);
    for (const kp of kitCascade.updatedKitProducts) ctx.maps.products.set(kp.id, kp);
    for (const i of updatedIngredientsLocal) ctx.maps.ingredients.set(i.id, i);
    for (const r of updatedRecipesMap.values()) ctx.maps.recipeItems.set(r.id, r);
    for (const k of updatedKitItemsMap.values()) ctx.maps.kitItems.set(k.id, k);
    for (const ki of kitCascade.updatedKitItems) ctx.maps.kitItems.set(ki.id, ki);
    ctx.emitters.customUnits();
    if (updatedProductsMap.size > 0 || kitCascade.updatedKitProducts.length > 0) ctx.emitters.products();
    if (updatedIngredientsLocal.length > 0) ctx.emitters.ingredients();
    if (updatedRecipesMap.size > 0) ctx.emitters.recipeItems();
    if (updatedKitItemsMap.size > 0 || kitCascade.updatedKitItems.length > 0) ctx.emitters.kitItems();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${basePath}/customUnits/${unitId}`);
  }
}

export async function deleteCustomUnitRecord(
  ctx: LedgerSessionCtx,
  unitId: string
): Promise<void> {
  const existing = ctx.maps.customUnits.get(unitId);
  if (!existing) return;

  const codeLower = existing.code.trim().toLowerCase();
  const usedInProducts = Array.from(ctx.maps.products.values()).filter(
    (p) => p.unit.trim().toLowerCase() === codeLower
  ).length;
  const usedInIngredients = Array.from(ctx.maps.ingredients.values()).filter(
    (i) => i.unit.trim().toLowerCase() === codeLower
  ).length;
  const usedInRecipes = Array.from(ctx.maps.recipeItems.values()).filter(
    (r) => r.unit.trim().toLowerCase() === codeLower
  ).length;
  const usedInConversions = Array.from(ctx.maps.customUnits.values()).filter(
    (cu) =>
      cu.id !== unitId &&
      cu.conversionBaseUnit &&
      cu.conversionBaseUnit.trim().toLowerCase() === codeLower
  ).length;
  if (usedInProducts > 0 || usedInIngredients > 0 || usedInRecipes > 0 || usedInConversions > 0) {
    throw new Error(
      `A unidade "${existing.code}" está em uso em ${usedInProducts + usedInIngredients + usedInRecipes + usedInConversions} registro(s) ou conversão(ões). Altere esses itens antes de excluir.`
    );
  }

  const basePath = `workspaces/${ctx.workspaceId}`;
  try {
    await deleteDoc(doc(db, basePath, 'customUnits', unitId));
    ctx.maps.customUnits.delete(unitId);
    ctx.emitters.customUnits();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${basePath}/customUnits/${unitId}`);
  }
}

export async function createCategoryRecord(
  ctx: LedgerSessionCtx,
  input: ProductCategoryInput
): Promise<ProductCategory> {
  const check = validateCategoryInput(input, Array.from(ctx.maps.categories.values()));
  if (!check.valid) throw new Error(check.errors[0]);

  const basePath = `workspaces/${ctx.workspaceId}`;
  const ref = doc(collection(db, basePath, 'categories'));
  try {
    await setDoc(ref, {
      ownerId: ctx.uid,
      name: check.sanitized.name,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const now = Date.now();
    const created: ProductCategory = {
      id: ref.id,
      ownerId: ctx.uid,
      name: check.sanitized.name,
      createdAtMs: now,
      updatedAtMs: now,
    };
    ctx.maps.categories.set(ref.id, created);
    ctx.emitters.categories();
    return created;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${basePath}/categories/${ref.id}`);
  }
}

export async function updateCategoryRecord(
  ctx: LedgerSessionCtx,
  categoryId: string,
  input: ProductCategoryInput
): Promise<void> {
  const existing = ctx.maps.categories.get(categoryId);
  if (!existing) throw new Error('Categoria não encontrada.');

  const check = validateCategoryInput(input, Array.from(ctx.maps.categories.values()), categoryId);
  if (!check.valid) throw new Error(check.errors[0]);

  const basePath = `workspaces/${ctx.workspaceId}`;
  const oldNameLower = existing.name.trim().toLowerCase();
  const nextName = check.sanitized.name;
  const now = Date.now();

  const ops: LedgerBatchOp[] = [
    {
      kind: 'update',
      ref: doc(db, basePath, 'categories', categoryId),
      data: {
        name: nextName,
        updatedAt: serverTimestamp(),
      },
    },
  ];

  const updatedProductsLocal: Product[] = [];
  if (existing.name !== nextName) {
    for (const prod of ctx.maps.products.values()) {
      if (prod.category.trim().toLowerCase() === oldNameLower) {
        ops.push({
          kind: 'update',
          ref: doc(db, basePath, 'products', prod.id),
          data: {
            category: nextName,
            updatedAt: serverTimestamp(),
          },
        });
        updatedProductsLocal.push({
          ...prod,
          category: nextName,
          updatedAtMs: now,
        });
      }
    }
  }

  try {
    await commitChunkedOps(ops);
    ctx.maps.categories.set(categoryId, {
      ...existing,
      name: nextName,
      updatedAtMs: now,
    });
    for (const prod of updatedProductsLocal) {
      ctx.maps.products.set(prod.id, prod);
    }
    ctx.emitters.categories();
    if (updatedProductsLocal.length > 0) ctx.emitters.products();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${basePath}/categories/${categoryId}`);
  }
}

export async function deleteCategoryRecord(
  ctx: LedgerSessionCtx,
  categoryId: string
): Promise<void> {
  const existing = ctx.maps.categories.get(categoryId);
  if (!existing) return;

  const nameLower = existing.name.trim().toLowerCase();
  const usedCount = Array.from(ctx.maps.products.values()).filter(
    (p) => p.category.trim().toLowerCase() === nameLower
  ).length;
  if (usedCount > 0) {
    throw new Error(
      `Há ${usedCount} produto(s) vinculado(s) à categoria "${existing.name}". Renomeie ou mova esses produtos antes de excluir.`
    );
  }

  const basePath = `workspaces/${ctx.workspaceId}`;
  try {
    await deleteDoc(doc(db, basePath, 'categories', categoryId));
    ctx.maps.categories.delete(categoryId);
    ctx.emitters.categories();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${basePath}/categories/${categoryId}`);
  }
}

export async function createPaymentMethodRecord(
  ctx: LedgerSessionCtx,
  input: WorkspacePaymentMethodInput
): Promise<WorkspacePaymentMethod> {
  const check = validatePaymentMethodInput(input, Array.from(ctx.maps.paymentMethods.values()));
  if (!check.valid) throw new Error(check.errors[0]);

  const basePath = `workspaces/${ctx.workspaceId}`;
  const ref = doc(collection(db, basePath, 'paymentMethods'));
  try {
    await setDoc(ref, {
      ownerId: ctx.uid,
      code: check.sanitized.code,
      label: check.sanitized.label,
      active: check.sanitized.active,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const now = Date.now();
    const created: WorkspacePaymentMethod = {
      id: ref.id,
      ownerId: ctx.uid,
      code: check.sanitized.code,
      label: check.sanitized.label,
      active: check.sanitized.active,
      createdAtMs: now,
      updatedAtMs: now,
    };
    ctx.maps.paymentMethods.set(ref.id, created);
    ctx.emitters.paymentMethods();
    return created;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${basePath}/paymentMethods/${ref.id}`);
  }
}

export async function updatePaymentMethodRecord(
  ctx: LedgerSessionCtx,
  methodId: string,
  input: WorkspacePaymentMethodInput
): Promise<void> {
  const existing = ctx.maps.paymentMethods.get(methodId);
  if (!existing) throw new Error('Forma de pagamento não encontrada.');

  const check = validatePaymentMethodInput(
    input,
    Array.from(ctx.maps.paymentMethods.values()),
    methodId
  );
  if (!check.valid) throw new Error(check.errors[0]);

  if (existing.code !== check.sanitized.code) {
    const hasHistoricalPayments = Array.from(ctx.maps.payments.values()).some(
      (p) => p.method === existing.code
    );
    if (hasHistoricalPayments) {
      throw new Error(
        'O código desta forma de pagamento não pode ser alterado porque já existem pagamentos registrados com ele; edite apenas o nome de exibição.'
      );
    }
  }

  const basePath = `workspaces/${ctx.workspaceId}`;
  try {
    await updateDoc(doc(db, basePath, 'paymentMethods', methodId), {
      code: check.sanitized.code,
      label: check.sanitized.label,
      active: check.sanitized.active,
      updatedAt: serverTimestamp(),
    });
    ctx.maps.paymentMethods.set(methodId, {
      ...existing,
      code: check.sanitized.code,
      label: check.sanitized.label,
      active: check.sanitized.active,
      updatedAtMs: Date.now(),
    });
    ctx.emitters.paymentMethods();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${basePath}/paymentMethods/${methodId}`);
  }
}

export async function deletePaymentMethodRecord(
  ctx: LedgerSessionCtx,
  methodId: string
): Promise<void> {
  const existing = ctx.maps.paymentMethods.get(methodId);
  if (!existing) return;

  const basePath = `workspaces/${ctx.workspaceId}`;
  try {
    await deleteDoc(doc(db, basePath, 'paymentMethods', methodId));
    ctx.maps.paymentMethods.delete(methodId);
    ctx.emitters.paymentMethods();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${basePath}/paymentMethods/${methodId}`);
  }
}

export async function initializeDefaultCatalogsRecords(ctx: LedgerSessionCtx): Promise<{
  addedCategories: number;
  addedUnits: number;
  addedPaymentMethods: number;
}> {
  const basePath = `workspaces/${ctx.workspaceId}`;
  const existingCatNames = new Set(
    Array.from(ctx.maps.categories.values()).map((c) => c.name.trim().toLowerCase())
  );
  const existingUnitCodes = new Set(
    Array.from(ctx.maps.customUnits.values()).map((u) => u.code.trim().toLowerCase())
  );
  const existingMethodCodes = new Set(
    Array.from(ctx.maps.paymentMethods.values()).map((m) => m.code.trim().toLowerCase())
  );

  const candidateCategories = new Set<string>(DEFAULT_CATEGORY_NAMES);
  for (const prod of ctx.maps.products.values()) {
    const cat = prod.category.trim();
    if (cat) candidateCategories.add(cat);
  }

  const basicLabelByCode = new Map<string, string>(
    DEFAULT_BASIC_UNITS.map((u) => [u.code.toLowerCase(), u.label])
  );
  const candidateUnits = new Map<string, { code: string; label: string }>();
  for (const basic of DEFAULT_BASIC_UNITS) {
    candidateUnits.set(basic.code.toLowerCase(), { code: basic.code, label: basic.label });
  }
  const collectUsedUnit = (rawUnit: string) => {
    const code = normalizeCustomUnitCode(rawUnit);
    if (!code || !isValidMeasureUnit(code)) return;
    const key = code.toLowerCase();
    if (!candidateUnits.has(key)) {
      candidateUnits.set(key, {
        code,
        label: basicLabelByCode.get(key) ?? code,
      });
    }
  };
  for (const prod of ctx.maps.products.values()) collectUsedUnit(prod.unit);
  for (const ing of ctx.maps.ingredients.values()) collectUsedUnit(ing.unit);
  for (const rec of ctx.maps.recipeItems.values()) collectUsedUnit(rec.unit);

  const ops: LedgerBatchOp[] = [];
  const newCategoriesLocal: ProductCategory[] = [];
  const newUnitsLocal: CustomUnit[] = [];
  const newMethodsLocal: WorkspacePaymentMethod[] = [];
  const now = Date.now();

  for (const name of candidateCategories) {
    const cleanName = name.trim().slice(0, BLUEPRINT_LIMITS.PRODUCT_CATEGORY_MAX);
    if (!cleanName || existingCatNames.has(cleanName.toLowerCase())) continue;
    existingCatNames.add(cleanName.toLowerCase());
    const ref = doc(collection(db, basePath, 'categories'));
    ops.push({
      kind: 'set',
      ref,
      data: {
        ownerId: ctx.uid,
        name: cleanName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
    });
    newCategoriesLocal.push({
      id: ref.id,
      ownerId: ctx.uid,
      name: cleanName,
      createdAtMs: now,
      updatedAtMs: now,
    });
  }

  for (const [key, unitCandidate] of candidateUnits.entries()) {
    if (existingUnitCodes.has(key)) continue;
    existingUnitCodes.add(key);
    const ref = doc(collection(db, basePath, 'customUnits'));
    ops.push({
      kind: 'set',
      ref,
      data: {
        ownerId: ctx.uid,
        code: unitCandidate.code,
        label: unitCandidate.label,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
    });
    newUnitsLocal.push({
      id: ref.id,
      ownerId: ctx.uid,
      code: unitCandidate.code,
      label: unitCandidate.label,
      createdAtMs: now,
      updatedAtMs: now,
    });
  }

  for (const defMethod of DEFAULT_PAYMENT_METHODS) {
    if (existingMethodCodes.has(defMethod.code.toLowerCase())) continue;
    existingMethodCodes.add(defMethod.code.toLowerCase());
    const ref = doc(collection(db, basePath, 'paymentMethods'));
    ops.push({
      kind: 'set',
      ref,
      data: {
        ownerId: ctx.uid,
        code: defMethod.code,
        label: defMethod.label,
        active: defMethod.active,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
    });
    newMethodsLocal.push({
      id: ref.id,
      ownerId: ctx.uid,
      code: defMethod.code,
      label: defMethod.label,
      active: defMethod.active,
      createdAtMs: now,
      updatedAtMs: now,
    });
  }

  if (ops.length === 0) {
    return { addedCategories: 0, addedUnits: 0, addedPaymentMethods: 0 };
  }

  try {
    await commitChunkedOps(ops);
    for (const c of newCategoriesLocal) ctx.maps.categories.set(c.id, c);
    for (const u of newUnitsLocal) ctx.maps.customUnits.set(u.id, u);
    for (const m of newMethodsLocal) ctx.maps.paymentMethods.set(m.id, m);
    if (newCategoriesLocal.length > 0) ctx.emitters.categories();
    if (newUnitsLocal.length > 0) ctx.emitters.customUnits();
    if (newMethodsLocal.length > 0) ctx.emitters.paymentMethods();
    return {
      addedCategories: newCategoriesLocal.length,
      addedUnits: newUnitsLocal.length,
      addedPaymentMethods: newMethodsLocal.length,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${basePath}/catalogs`);
  }
}

export async function createProductRecord(
  ctx: LedgerSessionCtx,
  input: ProductInput
): Promise<string> {
  const check = validateProductInput({
    ...input,
    showInSales: typeof input.showInSales === 'boolean' ? input.showInSales : true,
  });
  if (!check.valid) throw new Error(check.errors[0]);

  const ref = doc(collection(db, 'workspaces', ctx.workspaceId, 'products'));
  try {
    await setDoc(ref, {
      ownerId: ctx.uid,
      ...check.sanitized,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const now = Date.now();
    ctx.maps.products.set(ref.id, {
      id: ref.id,
      ownerId: ctx.uid,
      ...check.sanitized,
      showInSales: check.sanitized.showInSales ?? true,
      createdAtMs: now,
      updatedAtMs: now,
    });
    ctx.emitters.products();
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `workspaces/${ctx.workspaceId}/products/${ref.id}`);
  }
}

export async function updateProductRecord(
  ctx: LedgerSessionCtx,
  productId: string,
  input: ProductInput
): Promise<void> {
  const existingProd = ctx.maps.products.get(productId);
  const resolvedShowInSales =
    typeof input.showInSales === 'boolean' ? input.showInSales : (existingProd?.showInSales ?? true);
  const check = validateProductInput({
    ...input,
    showInSales: resolvedShowInSales,
  });
  if (!check.valid) throw new Error(check.errors[0]);

  const basePath = `workspaces/${ctx.workspaceId}`;
  const { costPriceCents, recipeYield, recipeNotes, recipeCompleted, isKit, kitPricingMode, ...baseFields } =
    check.sanitized;
  const updatePayload: Record<string, unknown> = {
    ...baseFields,
    costPriceCents: costPriceCents !== undefined ? costPriceCents : deleteField(),
    recipeYield: recipeYield !== undefined ? recipeYield : deleteField(),
    recipeNotes: recipeNotes !== undefined ? recipeNotes : deleteField(),
    recipeCompleted: recipeCompleted !== undefined ? recipeCompleted : deleteField(),
    isKit: isKit !== undefined ? isKit : deleteField(),
    kitPricingMode: kitPricingMode !== undefined ? kitPricingMode : deleteField(),
    updatedAt: serverTimestamp(),
  };

  const now = Date.now();
  const ops: LedgerBatchOp[] = [
    {
      kind: 'update',
      ref: doc(db, basePath, 'products', productId),
      data: updatePayload,
    },
  ];

  const nextProductsMap = new Map(ctx.maps.products);
  const updatedLocalProduct: Product = {
    id: productId,
    ownerId: existingProd?.ownerId ?? ctx.uid,
    ...baseFields,
    showInSales: resolvedShowInSales,
    createdAtMs: existingProd?.createdAtMs ?? now,
    updatedAtMs: now,
  };
  if (costPriceCents !== undefined) updatedLocalProduct.costPriceCents = costPriceCents;
  if (recipeYield !== undefined) updatedLocalProduct.recipeYield = recipeYield;
  if (recipeNotes !== undefined) updatedLocalProduct.recipeNotes = recipeNotes;
  if (recipeCompleted !== undefined) updatedLocalProduct.recipeCompleted = recipeCompleted;
  if (isKit !== undefined) updatedLocalProduct.isKit = isKit;
  if (kitPricingMode !== undefined) updatedLocalProduct.kitPricingMode = kitPricingMode;
  nextProductsMap.set(productId, updatedLocalProduct);

  const kitCascade = collectAffectedKitUpdates(
    ctx.maps,
    nextProductsMap,
    new Set([productId]),
    basePath,
    now
  );
  ops.push(...kitCascade.ops);

  try {
    await commitChunkedOps(ops);
    ctx.maps.products.set(productId, updatedLocalProduct);
    for (const kp of kitCascade.updatedKitProducts) {
      ctx.maps.products.set(kp.id, kp);
    }
    for (const ki of kitCascade.updatedKitItems) {
      ctx.maps.kitItems.set(ki.id, ki);
    }
    ctx.emitters.products();
    if (kitCascade.updatedKitItems.length > 0) ctx.emitters.kitItems();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `workspaces/${ctx.workspaceId}/products/${productId}`);
  }
}

export async function saveProductWithRecipeRecord(
  ctx: LedgerSessionCtx,
  opts: {
    productId?: string;
    product: ProductInput;
    recipeItems: RecipeItemInput[];
    recipeYield: number;
    recipeNotes?: string;
    recipeCompleted?: boolean;
  }
): Promise<string> {
  const existingLocalProduct = opts.productId ? ctx.maps.products.get(opts.productId) : undefined;
  const resolvedShowInSales =
    typeof opts.product.showInSales === 'boolean'
      ? opts.product.showInSales
      : (existingLocalProduct?.showInSales ?? true);
  const productCheck = validateProductInput({
    ...opts.product,
    showInSales: resolvedShowInSales,
    recipeNotes: opts.recipeNotes ?? opts.product.recipeNotes,
    recipeCompleted: opts.recipeCompleted ?? opts.product.recipeCompleted,
  });
  if (!productCheck.valid) throw new Error(productCheck.errors[0]);

  const ingredientsById = ctx.maps.ingredients;
  const currentCustomUnits = Array.from(ctx.maps.customUnits.values());
  const hasRecipe = opts.recipeItems.length > 0;
  const effectiveYield = hasRecipe ? opts.recipeYield : 1;

  if (hasRecipe) {
    const recipeCheck = validateRecipeLines(
      opts.recipeItems,
      ingredientsById,
      effectiveYield,
      currentCustomUnits
    );
    if (!recipeCheck.valid) throw new Error(recipeCheck.errors[0]);
  }

  const computedSummary = hasRecipe
    ? computeRecipeCostSummary(opts.recipeItems, ingredientsById, effectiveYield, currentCustomUnits)
    : null;

  if (computedSummary && (computedSummary.hasIncompatibleUnits || computedSummary.missingIngredientsCount > 0)) {
    throw new Error('Corrija as unidades incompatíveis ou ingredientes ausentes na receita antes de salvar.');
  }

  const basePath = `workspaces/${ctx.workspaceId}`;
  const isEditing = Boolean(opts.productId);
  const productRef = isEditing
    ? doc(db, basePath, 'products', opts.productId!)
    : doc(collection(db, basePath, 'products'));
  const targetProductId = productRef.id;

  const existingRecipeItems = Array.from(ctx.maps.recipeItems.values()).filter(
    (item) => item.productId === targetProductId
  );
  const existingKitItems = Array.from(ctx.maps.kitItems.values()).filter(
    (item) => item.kitProductId === targetProductId
  );

  const resolvedCostPriceCents = hasRecipe
    ? computedSummary!.unitCostCents
    : productCheck.sanitized.costPriceCents;
  const resolvedRecipeYield = hasRecipe ? computedSummary!.recipeYield : undefined;
  const resolvedRecipeNotes = productCheck.sanitized.recipeNotes;
  const resolvedRecipeCompleted = hasRecipe ? Boolean(productCheck.sanitized.recipeCompleted) : undefined;

  const ops: LedgerBatchOp[] = [];
  const {
    costPriceCents: _ignoredCost,
    recipeYield: _ignoredYield,
    recipeNotes: _ignoredNotes,
    recipeCompleted: _ignoredCompleted,
    isKit: _ignoredIsKit,
    kitPricingMode: _ignoredKitMode,
    ...baseProductFields
  } = productCheck.sanitized;

  if (isEditing) {
    ops.push({
      kind: 'update',
      ref: productRef,
      data: {
        ...baseProductFields,
        costPriceCents: resolvedCostPriceCents !== undefined ? resolvedCostPriceCents : deleteField(),
        recipeYield: resolvedRecipeYield !== undefined ? resolvedRecipeYield : deleteField(),
        recipeNotes: resolvedRecipeNotes !== undefined ? resolvedRecipeNotes : deleteField(),
        recipeCompleted: resolvedRecipeCompleted !== undefined ? resolvedRecipeCompleted : deleteField(),
        isKit: deleteField(),
        kitPricingMode: deleteField(),
        updatedAt: serverTimestamp(),
      },
    });
  } else {
    const createData: Record<string, unknown> = {
      ownerId: ctx.uid,
      ...baseProductFields,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (resolvedCostPriceCents !== undefined) createData.costPriceCents = resolvedCostPriceCents;
    if (resolvedRecipeYield !== undefined) createData.recipeYield = resolvedRecipeYield;
    if (resolvedRecipeNotes !== undefined) createData.recipeNotes = resolvedRecipeNotes;
    if (resolvedRecipeCompleted !== undefined) createData.recipeCompleted = resolvedRecipeCompleted;
    ops.push({ kind: 'set', ref: productRef, data: createData });
  }

  const removedRecipeIds: string[] = [];
  for (const oldItem of existingRecipeItems) {
    removedRecipeIds.push(oldItem.id);
    ops.push({ kind: 'delete', ref: doc(db, basePath, 'recipeItems', oldItem.id) });
  }

  const removedKitItemIds: string[] = [];
  for (const oldKitItem of existingKitItems) {
    removedKitItemIds.push(oldKitItem.id);
    ops.push({ kind: 'delete', ref: doc(db, basePath, 'kitItems', oldKitItem.id) });
  }

  const createdLocalRecipeItems: RecipeItem[] = [];
  const now = Date.now();
  for (const line of opts.recipeItems) {
    const ing = ingredientsById.get(line.ingredientId)!;
    const lineRef = doc(collection(db, basePath, 'recipeItems'));
    const cleanQty = Math.round(line.quantity * 10000) / 10000;
    const ingName = ing.name.slice(0, BLUEPRINT_LIMITS.INGREDIENT_NAME_MAX);
    ops.push({
      kind: 'set',
      ref: lineRef,
      data: {
        ownerId: ctx.uid,
        productId: targetProductId,
        ingredientId: ing.id,
        ingredientNameSnapshot: ingName,
        quantity: cleanQty,
        unit: line.unit,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
    });
    createdLocalRecipeItems.push({
      id: lineRef.id,
      ownerId: ctx.uid,
      productId: targetProductId,
      ingredientId: ing.id,
      ingredientNameSnapshot: ingName,
      quantity: cleanQty,
      unit: line.unit,
      createdAtMs: now,
      updatedAtMs: now,
    });
  }

  const nextLocalProduct: Product = {
    id: targetProductId,
    ownerId: existingLocalProduct?.ownerId ?? ctx.uid,
    ...baseProductFields,
    showInSales: resolvedShowInSales,
    costPriceCents: resolvedCostPriceCents,
    recipeYield: resolvedRecipeYield,
    createdAtMs: existingLocalProduct?.createdAtMs ?? now,
    updatedAtMs: now,
  };
  if (resolvedRecipeNotes !== undefined) nextLocalProduct.recipeNotes = resolvedRecipeNotes;
  if (resolvedRecipeCompleted !== undefined) nextLocalProduct.recipeCompleted = resolvedRecipeCompleted;

  const removedKitItemIdSet = new Set(removedKitItemIds);
  const nextKitItemsSnapshot = Array.from(ctx.maps.kitItems.values()).filter(
    (k) => !removedKitItemIdSet.has(k.id)
  );

  let kitCascade: ReturnType<typeof collectAffectedKitUpdates> = {
    ops: [],
    updatedKitProducts: [],
    updatedKitItems: [],
  };
  if (isEditing) {
    const nextProductsMap = new Map(ctx.maps.products);
    nextProductsMap.set(targetProductId, nextLocalProduct);
    kitCascade = collectAffectedKitUpdates(
      ctx.maps,
      nextProductsMap,
      new Set([targetProductId]),
      basePath,
      now,
      nextKitItemsSnapshot
    );
    ops.push(...kitCascade.ops);
  }

  try {
    await commitChunkedOps(ops);
    ctx.maps.products.set(targetProductId, nextLocalProduct);
    for (const kp of kitCascade.updatedKitProducts) {
      ctx.maps.products.set(kp.id, kp);
    }
    for (const ki of kitCascade.updatedKitItems) {
      ctx.maps.kitItems.set(ki.id, ki);
    }
    pruneCollectionItems(ctx.maps.recipeItems, removedRecipeIds);
    upsertCollectionItems(ctx.maps.recipeItems, createdLocalRecipeItems);
    if (removedKitItemIds.length > 0) {
      pruneCollectionItems(ctx.maps.kitItems, removedKitItemIds);
    }
    ctx.emitters.products();
    ctx.emitters.recipeItems();
    if (removedKitItemIds.length > 0 || kitCascade.updatedKitItems.length > 0) ctx.emitters.kitItems();
    return targetProductId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${basePath}/products/${targetProductId}`);
  }
}

export async function saveProductWithKitRecord(
  ctx: LedgerSessionCtx,
  opts: {
    productId?: string;
    name: string;
    sku: string;
    category: string;
    unit: string;
    unitPriceCents: number;
    active: boolean;
    showInSales?: boolean;
    pricingMode: KitPricingMode;
    items: KitItemInput[];
    ingredientItems?: RecipeItemInput[];
  }
): Promise<string> {
  const allCurrentKitItems = Array.from(ctx.maps.kitItems.values());
  const linesCheck = validateKitLines(opts.items, ctx.maps.products, opts.productId, allCurrentKitItems);
  if (!linesCheck.valid) throw new Error(linesCheck.errors[0]);

  const extraIngredientLines = opts.ingredientItems ?? [];
  const currentCustomUnits = Array.from(ctx.maps.customUnits.values());
  if (extraIngredientLines.length > 0) {
    const ingCheck = validateRecipeLines(
      extraIngredientLines,
      ctx.maps.ingredients,
      1,
      currentCustomUnits
    );
    if (!ingCheck.valid) throw new Error(ingCheck.errors[0]);
  }

  const summary = computeKitPricingSummary(
    opts.items,
    ctx.maps.products,
    opts.pricingMode,
    extraIngredientLines,
    ctx.maps.ingredients,
    currentCustomUnits
  );
  if (summary.hasIncompatibleIngredientUnits) {
    throw new Error('Há ingredientes extras com unidade incompatível no kit.');
  }
  if (summary.missingIngredientsCount > 0) {
    throw new Error('Um ou mais ingredientes selecionados no kit não foram encontrados.');
  }

  const existingLocalProduct = opts.productId ? ctx.maps.products.get(opts.productId) : undefined;
  const resolvedShowInSales =
    typeof opts.showInSales === 'boolean' ? opts.showInSales : (existingLocalProduct?.showInSales ?? true);

  const productCheck = validateProductInput({
    name: opts.name,
    sku: opts.sku,
    category: opts.category,
    unit: opts.unit,
    unitPriceCents: opts.unitPriceCents,
    costPriceCents: summary.costPriceCents,
    active: opts.active,
    showInSales: resolvedShowInSales,
    isKit: true,
    kitPricingMode: opts.pricingMode,
  });
  if (!productCheck.valid) throw new Error(productCheck.errors[0]);

  const basePath = `workspaces/${ctx.workspaceId}`;
  const isEditing = Boolean(opts.productId);
  const productRef = isEditing
    ? doc(db, basePath, 'products', opts.productId!)
    : doc(collection(db, basePath, 'products'));
  const targetProductId = productRef.id;

  const existingKitItems = allCurrentKitItems.filter((k) => k.kitProductId === targetProductId);
  const allCurrentRecipeItems = Array.from(ctx.maps.recipeItems.values());
  const existingRecipeItems = allCurrentRecipeItems.filter((r) => r.productId === targetProductId);

  const ops: LedgerBatchOp[] = [];
  const {
    costPriceCents: sanitizedCostPriceCents,
    isKit: _ignoredIsKit,
    kitPricingMode: _ignoredKitMode,
    ...baseFields
  } = productCheck.sanitized;

  if (isEditing) {
    ops.push({
      kind: 'update',
      ref: productRef,
      data: {
        ...baseFields,
        costPriceCents: sanitizedCostPriceCents !== undefined ? sanitizedCostPriceCents : deleteField(),
        recipeYield: deleteField(),
        recipeNotes: deleteField(),
        recipeCompleted: deleteField(),
        isKit: true,
        kitPricingMode: opts.pricingMode,
        updatedAt: serverTimestamp(),
      },
    });
  } else {
    const createData: Record<string, unknown> = {
      ownerId: ctx.uid,
      ...baseFields,
      isKit: true,
      kitPricingMode: opts.pricingMode,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (sanitizedCostPriceCents !== undefined) {
      createData.costPriceCents = sanitizedCostPriceCents;
    }
    ops.push({ kind: 'set', ref: productRef, data: createData });
  }

  const removedRecipeIds: string[] = [];
  for (const oldRecipeItem of existingRecipeItems) {
    removedRecipeIds.push(oldRecipeItem.id);
    ops.push({ kind: 'delete', ref: doc(db, basePath, 'recipeItems', oldRecipeItem.id) });
  }

  const removedKitItemIds: string[] = [];
  for (const oldItem of existingKitItems) {
    removedKitItemIds.push(oldItem.id);
    ops.push({ kind: 'delete', ref: doc(db, basePath, 'kitItems', oldItem.id) });
  }

  const createdLocalRecipeItems: RecipeItem[] = [];
  const now = Date.now();
  for (const ingLine of extraIngredientLines) {
    const ing = ctx.maps.ingredients.get(ingLine.ingredientId)!;
    const lineRef = doc(collection(db, basePath, 'recipeItems'));
    const cleanQty = Math.round(ingLine.quantity * 10000) / 10000;
    const ingName = ing.name.slice(0, BLUEPRINT_LIMITS.INGREDIENT_NAME_MAX);
    ops.push({
      kind: 'set',
      ref: lineRef,
      data: {
        ownerId: ctx.uid,
        productId: targetProductId,
        ingredientId: ing.id,
        ingredientNameSnapshot: ingName,
        quantity: cleanQty,
        unit: ingLine.unit,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
    });
    createdLocalRecipeItems.push({
      id: lineRef.id,
      ownerId: ctx.uid,
      productId: targetProductId,
      ingredientId: ing.id,
      ingredientNameSnapshot: ingName,
      quantity: cleanQty,
      unit: ingLine.unit,
      createdAtMs: now,
      updatedAtMs: now,
    });
  }

  const createdLocalKitItems: KitItem[] = [];
  for (const line of opts.items) {
    const comp = ctx.maps.products.get(line.componentProductId)!;
    const lineRef = doc(collection(db, basePath, 'kitItems'));
    const cleanQty = Math.round(line.quantity * 10000) / 10000;
    const compNameSnap = comp.name.slice(0, BLUEPRINT_LIMITS.PRODUCT_NAME_MAX);
    const compUnitSnap = comp.unit.slice(0, BLUEPRINT_LIMITS.PRODUCT_UNIT_MAX);

    ops.push({
      kind: 'set',
      ref: lineRef,
      data: {
        ownerId: ctx.uid,
        kitProductId: targetProductId,
        componentProductId: comp.id,
        componentProductNameSnapshot: compNameSnap,
        componentUnitSnapshot: compUnitSnap,
        quantity: cleanQty,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
    });

    createdLocalKitItems.push({
      id: lineRef.id,
      ownerId: ctx.uid,
      kitProductId: targetProductId,
      componentProductId: comp.id,
      componentProductNameSnapshot: compNameSnap,
      componentUnitSnapshot: compUnitSnap,
      quantity: cleanQty,
      createdAtMs: now,
      updatedAtMs: now,
    });
  }

  const nextLocalProduct: Product = {
    id: targetProductId,
    ownerId: existingLocalProduct?.ownerId ?? ctx.uid,
    ...baseFields,
    showInSales: resolvedShowInSales,
    isKit: true,
    kitPricingMode: opts.pricingMode,
    createdAtMs: existingLocalProduct?.createdAtMs ?? now,
    updatedAtMs: now,
  };
  if (sanitizedCostPriceCents !== undefined) {
    nextLocalProduct.costPriceCents = sanitizedCostPriceCents;
  }

  const removedKitItemIdSet = new Set(removedKitItemIds);
  const nextKitItemsSnapshot = [
    ...allCurrentKitItems.filter((k) => !removedKitItemIdSet.has(k.id)),
    ...createdLocalKitItems,
  ];
  const removedRecipeIdSet = new Set(removedRecipeIds);
  const nextRecipeItemsSnapshot = [
    ...allCurrentRecipeItems.filter((r) => !removedRecipeIdSet.has(r.id)),
    ...createdLocalRecipeItems,
  ];

  let kitCascade: ReturnType<typeof collectAffectedKitUpdates> = {
    ops: [],
    updatedKitProducts: [],
    updatedKitItems: [],
  };
  if (isEditing) {
    const nextProductsMap = new Map(ctx.maps.products);
    nextProductsMap.set(targetProductId, nextLocalProduct);
    kitCascade = collectAffectedKitUpdates(
      ctx.maps,
      nextProductsMap,
      new Set([targetProductId]),
      basePath,
      now,
      nextKitItemsSnapshot,
      nextRecipeItemsSnapshot
    );
    ops.push(...kitCascade.ops);
  }

  try {
    await commitChunkedOps(ops);
    ctx.maps.products.set(targetProductId, nextLocalProduct);
    for (const kp of kitCascade.updatedKitProducts) {
      ctx.maps.products.set(kp.id, kp);
    }
    for (const ki of kitCascade.updatedKitItems) {
      ctx.maps.kitItems.set(ki.id, ki);
    }
    if (removedRecipeIds.length > 0 || createdLocalRecipeItems.length > 0) {
      pruneCollectionItems(ctx.maps.recipeItems, removedRecipeIds);
      upsertCollectionItems(ctx.maps.recipeItems, createdLocalRecipeItems);
      ctx.emitters.recipeItems();
    }
    pruneCollectionItems(ctx.maps.kitItems, removedKitItemIds);
    upsertCollectionItems(ctx.maps.kitItems, createdLocalKitItems);
    ctx.emitters.products();
    ctx.emitters.kitItems();
    return targetProductId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${basePath}/products/${targetProductId}`);
  }
}

export async function toggleProductActiveRecord(
  workspaceId: string,
  product: Product
): Promise<void> {
  try {
    await updateDoc(doc(db, 'workspaces', workspaceId, 'products', product.id), {
      active: !product.active,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `workspaces/${workspaceId}/products/${product.id}`);
  }
}

export async function toggleProductShowInSalesRecord(
  ctx: LedgerSessionCtx,
  product: Product
): Promise<void> {
  const nextShowInSales = product.showInSales === false;
  try {
    await updateDoc(doc(db, 'workspaces', ctx.workspaceId, 'products', product.id), {
      showInSales: nextShowInSales,
      updatedAt: serverTimestamp(),
    });
    const existingProd = ctx.maps.products.get(product.id);
    if (existingProd) {
      ctx.maps.products.set(product.id, {
        ...existingProd,
        showInSales: nextShowInSales,
        updatedAtMs: Date.now(),
      });
      ctx.emitters.products();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `workspaces/${ctx.workspaceId}/products/${product.id}`);
  }
}

export async function deleteProductRecord(
  ctx: LedgerSessionCtx,
  productId: string
): Promise<void> {
  const usedInKits = Array.from(ctx.maps.kitItems.values()).some(
    (k) => k.componentProductId === productId && k.kitProductId !== productId
  );
  if (usedInKits) {
    throw new Error('Este produto faz parte de um ou mais kits. Remova-o dos kits antes de excluir.');
  }

  const basePath = `workspaces/${ctx.workspaceId}`;
  const productRecipeItems = Array.from(ctx.maps.recipeItems.values()).filter(
    (r) => r.productId === productId
  );
  const productKitItems = Array.from(ctx.maps.kitItems.values()).filter(
    (k) => k.kitProductId === productId
  );
  const batch = writeBatch(db);
  batch.delete(doc(db, basePath, 'products', productId));
  const removedRecipeIds: string[] = [];
  for (const item of productRecipeItems) {
    removedRecipeIds.push(item.id);
    batch.delete(doc(db, basePath, 'recipeItems', item.id));
  }
  const removedKitItemIds: string[] = [];
  for (const kItem of productKitItems) {
    removedKitItemIds.push(kItem.id);
    batch.delete(doc(db, basePath, 'kitItems', kItem.id));
  }

  try {
    await batch.commit();
    ctx.maps.products.delete(productId);
    pruneCollectionItems(ctx.maps.recipeItems, removedRecipeIds);
    pruneCollectionItems(ctx.maps.kitItems, removedKitItemIds);
    ctx.emitters.products();
    ctx.emitters.recipeItems();
    if (removedKitItemIds.length > 0) ctx.emitters.kitItems();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${basePath}/products/${productId}`);
  }
}

export async function createIngredientRecord(
  ctx: LedgerSessionCtx,
  input: IngredientInput
): Promise<string> {
  const check = validateIngredientInput(input);
  if (!check.valid) throw new Error(check.errors[0]);

  const basePath = `workspaces/${ctx.workspaceId}`;
  const ingRef = doc(collection(db, basePath, 'ingredients'));
  const historyRef = doc(collection(db, basePath, 'ingredientPriceHistory'));
  const { recordedDate, ...ingFields } = check.sanitized;

  const batch = writeBatch(db);
  batch.set(ingRef, {
    ownerId: ctx.uid,
    ...ingFields,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(historyRef, {
    ownerId: ctx.uid,
    ingredientId: ingRef.id,
    ingredientNameSnapshot: ingFields.name,
    unit: ingFields.unit,
    packageQuantity: ingFields.packageQuantity,
    packagePriceCents: ingFields.packagePriceCents,
    recordedDate,
    notes: ingFields.notes || 'Cadastro inicial',
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    const now = Date.now();
    ctx.maps.ingredients.set(ingRef.id, {
      id: ingRef.id,
      ownerId: ctx.uid,
      ...ingFields,
      createdAtMs: now,
      updatedAtMs: now,
    });
    ctx.maps.ingredientPriceHistory.set(historyRef.id, {
      id: historyRef.id,
      ownerId: ctx.uid,
      ingredientId: ingRef.id,
      ingredientNameSnapshot: ingFields.name,
      unit: ingFields.unit,
      packageQuantity: ingFields.packageQuantity,
      packagePriceCents: ingFields.packagePriceCents,
      recordedDate,
      notes: ingFields.notes || 'Cadastro inicial',
      createdAtMs: now,
    });
    ctx.emitters.ingredients();
    ctx.emitters.ingredientPriceHistory();
    return ingRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${basePath}/ingredients/${ingRef.id}`);
  }
}

export async function createIngredientsBatchRecords(
  ctx: LedgerSessionCtx,
  inputs: IngredientInput[]
): Promise<string[]> {
  if (!inputs || inputs.length === 0) {
    throw new Error('Informe pelo menos um ingrediente para cadastrar.');
  }
  if (inputs.length > 50) {
    throw new Error('Cadastre no máximo 50 ingredientes por lote.');
  }

  const sanitizedList = inputs.map((input, idx) => {
    const check = validateIngredientInput(input);
    if (!check.valid) {
      throw new Error(`Ingrediente ${idx + 1}: ${check.errors[0]}`);
    }
    return check.sanitized;
  });

  const basePath = `workspaces/${ctx.workspaceId}`;
  const now = Date.now();
  const createdIds: string[] = [];
  const localIngredients: Ingredient[] = [];
  const localHistories: IngredientPriceHistoryEntry[] = [];
  const ops: LedgerBatchOp[] = [];

  for (const sanitized of sanitizedList) {
    const ingRef = doc(collection(db, basePath, 'ingredients'));
    const historyRef = doc(collection(db, basePath, 'ingredientPriceHistory'));
    const { recordedDate, ...ingFields } = sanitized;

    ops.push({
      kind: 'set',
      ref: ingRef,
      data: {
        ownerId: ctx.uid,
        ...ingFields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
    });
    ops.push({
      kind: 'set',
      ref: historyRef,
      data: {
        ownerId: ctx.uid,
        ingredientId: ingRef.id,
        ingredientNameSnapshot: ingFields.name,
        unit: ingFields.unit,
        packageQuantity: ingFields.packageQuantity,
        packagePriceCents: ingFields.packagePriceCents,
        recordedDate,
        notes: ingFields.notes || 'Cadastro inicial',
        createdAt: serverTimestamp(),
      },
    });

    createdIds.push(ingRef.id);
    localIngredients.push({
      id: ingRef.id,
      ownerId: ctx.uid,
      ...ingFields,
      createdAtMs: now,
      updatedAtMs: now,
    });
    localHistories.push({
      id: historyRef.id,
      ownerId: ctx.uid,
      ingredientId: ingRef.id,
      ingredientNameSnapshot: ingFields.name,
      unit: ingFields.unit,
      packageQuantity: ingFields.packageQuantity,
      packagePriceCents: ingFields.packagePriceCents,
      recordedDate,
      notes: ingFields.notes || 'Cadastro inicial',
      createdAtMs: now,
    });
  }

  try {
    await commitChunkedOps(ops);
    for (const ing of localIngredients) ctx.maps.ingredients.set(ing.id, ing);
    for (const hist of localHistories) ctx.maps.ingredientPriceHistory.set(hist.id, hist);
    ctx.emitters.ingredients();
    ctx.emitters.ingredientPriceHistory();
    return createdIds;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${basePath}/ingredients`);
  }
}

export async function updateIngredientRecord(
  ctx: LedgerSessionCtx,
  ingredientId: string,
  input: IngredientInput,
  options?: { forceLogHistory?: boolean }
): Promise<void> {
  const check = validateIngredientInput(input);
  if (!check.valid) throw new Error(check.errors[0]);

  const existingIng = ctx.maps.ingredients.get(ingredientId);
  if (!existingIng) throw new Error('Ingrediente não encontrado.');

  const basePath = `workspaces/${ctx.workspaceId}`;
  const { recordedDate, ...ingFields } = check.sanitized;
  const priceOrMeasureChanged =
    existingIng.packagePriceCents !== ingFields.packagePriceCents ||
    existingIng.packageQuantity !== ingFields.packageQuantity ||
    existingIng.unit !== ingFields.unit;
  const shouldLogHistory = Boolean(options?.forceLogHistory) || priceOrMeasureChanged;

  const updatedIngredient: Ingredient = {
    ...existingIng,
    ...ingFields,
    updatedAtMs: Date.now(),
  };
  const nextIngredientsMap = new Map(ctx.maps.ingredients);
  nextIngredientsMap.set(ingredientId, updatedIngredient);

  const allRecipeItems = Array.from(ctx.maps.recipeItems.values());
  const affectedRecipeItems = allRecipeItems.filter((r) => r.ingredientId === ingredientId);
  const affectedProductIds = Array.from(new Set(affectedRecipeItems.map((r) => r.productId)));

  const ops: LedgerBatchOp[] = [
    {
      kind: 'update',
      ref: doc(db, basePath, 'ingredients', ingredientId),
      data: {
        ...ingFields,
        updatedAt: serverTimestamp(),
      },
    },
  ];

  let createdHistoryEntry: IngredientPriceHistoryEntry | null = null;
  if (shouldLogHistory) {
    const historyRef = doc(collection(db, basePath, 'ingredientPriceHistory'));
    const noteText =
      ingFields.notes || (priceOrMeasureChanged ? 'Atualização de preço' : 'Registro de preço');
    ops.push({
      kind: 'set',
      ref: historyRef,
      data: {
        ownerId: ctx.uid,
        ingredientId,
        ingredientNameSnapshot: ingFields.name,
        unit: ingFields.unit,
        packageQuantity: ingFields.packageQuantity,
        packagePriceCents: ingFields.packagePriceCents,
        recordedDate,
        notes: noteText.slice(0, BLUEPRINT_LIMITS.INGREDIENT_NOTES_MAX),
        createdAt: serverTimestamp(),
      },
    });
    createdHistoryEntry = {
      id: historyRef.id,
      ownerId: ctx.uid,
      ingredientId,
      ingredientNameSnapshot: ingFields.name,
      unit: ingFields.unit,
      packageQuantity: ingFields.packageQuantity,
      packagePriceCents: ingFields.packagePriceCents,
      recordedDate,
      notes: noteText.slice(0, BLUEPRINT_LIMITS.INGREDIENT_NOTES_MAX),
      createdAtMs: Date.now(),
    };
  }

  if (existingIng.name !== ingFields.name) {
    for (const r of affectedRecipeItems) {
      ops.push({
        kind: 'update',
        ref: doc(db, basePath, 'recipeItems', r.id),
        data: {
          ingredientNameSnapshot: ingFields.name,
          updatedAt: serverTimestamp(),
        },
      });
    }
  }

  const updatedProductsLocal: Product[] = [];
  const directAffectedKitIds = new Set<string>();
  const nextProductsMap = new Map(ctx.maps.products);
  const currentCustomUnits = Array.from(ctx.maps.customUnits.values());
  const recipeLinesByProductId = new Map<string, RecipeItem[]>();
  for (const r of allRecipeItems) {
    const list = recipeLinesByProductId.get(r.productId);
    if (list) list.push(r);
    else recipeLinesByProductId.set(r.productId, [r]);
  }
  const now = Date.now();
  for (const prodId of affectedProductIds) {
    const prod = ctx.maps.products.get(prodId);
    if (!prod) continue;
    if (prod.isKit) {
      directAffectedKitIds.add(prodId);
      continue;
    }
    const prodLines = recipeLinesByProductId.get(prodId) ?? [];
    const summary = computeRecipeCostSummary(
      prodLines,
      nextIngredientsMap,
      prod.recipeYield ?? 1,
      currentCustomUnits
    );
    if (!summary.hasIncompatibleUnits && summary.missingIngredientsCount === 0) {
      ops.push({
        kind: 'update',
        ref: doc(db, basePath, 'products', prodId),
        data: {
          costPriceCents: summary.unitCostCents,
          updatedAt: serverTimestamp(),
        },
      });
      const nextProd: Product = {
        ...prod,
        costPriceCents: summary.unitCostCents,
        updatedAtMs: now,
      };
      nextProductsMap.set(prodId, nextProd);
      updatedProductsLocal.push(nextProd);
    }
  }

  const kitCascade = collectAffectedKitUpdates(
    ctx.maps,
    nextProductsMap,
    new Set(updatedProductsLocal.map((p) => p.id)),
    basePath,
    now,
    undefined,
    allRecipeItems,
    nextIngredientsMap,
    directAffectedKitIds
  );
  for (const kop of kitCascade.ops) {
    if (kop.kind !== 'delete') {
      ops.push(kop);
    }
  }

  try {
    await commitChunkedOps(ops);
    ctx.maps.ingredients.set(ingredientId, updatedIngredient);
    if (createdHistoryEntry) {
      ctx.maps.ingredientPriceHistory.set(createdHistoryEntry.id, createdHistoryEntry);
    }
    if (existingIng.name !== ingFields.name) {
      for (const r of affectedRecipeItems) {
        ctx.maps.recipeItems.set(r.id, {
          ...r,
          ingredientNameSnapshot: ingFields.name,
          updatedAtMs: now,
        });
      }
      ctx.emitters.recipeItems();
    }
    for (const p of updatedProductsLocal) ctx.maps.products.set(p.id, p);
    for (const kp of kitCascade.updatedKitProducts) ctx.maps.products.set(kp.id, kp);
    for (const ki of kitCascade.updatedKitItems) ctx.maps.kitItems.set(ki.id, ki);
    ctx.emitters.ingredients();
    if (createdHistoryEntry) ctx.emitters.ingredientPriceHistory();
    if (updatedProductsLocal.length > 0 || kitCascade.updatedKitProducts.length > 0) {
      ctx.emitters.products();
    }
    if (kitCascade.updatedKitItems.length > 0) ctx.emitters.kitItems();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${basePath}/ingredients/${ingredientId}`);
  }
}

export async function deleteIngredientRecord(
  ctx: LedgerSessionCtx,
  ingredientId: string,
  isHistoryLoadedForIngredient: boolean
): Promise<void> {
  const usedInRecipes = Array.from(ctx.maps.recipeItems.values()).some(
    (r) => r.ingredientId === ingredientId
  );
  if (usedInRecipes) {
    throw new Error(
      'Este ingrediente faz parte da receita de um ou mais produtos ou kits. Remova-o antes de excluir.'
    );
  }

  const basePath = `workspaces/${ctx.workspaceId}`;
  let historyEntries = Array.from(ctx.maps.ingredientPriceHistory.values()).filter(
    (h) => h.ingredientId === ingredientId
  );
  if (!isHistoryLoadedForIngredient && ctx.workspaceId) {
    try {
      const histSnap = await getDocs(
        query(collection(db, basePath, 'ingredientPriceHistory'), where('ingredientId', '==', ingredientId))
      );
      historyEntries = histSnap.docs.map(mapIngredientPriceHistoryDoc);
    } catch {
      // Prossegue com as entradas locais caso a busca falhe
    }
  }
  const ops: LedgerBatchOp[] = [
    { kind: 'delete', ref: doc(db, basePath, 'ingredients', ingredientId) },
    ...historyEntries.map((h) => ({
      kind: 'delete' as const,
      ref: doc(db, basePath, 'ingredientPriceHistory', h.id),
    })),
  ];

  try {
    await commitChunkedOps(ops);
    ctx.maps.ingredients.delete(ingredientId);
    pruneCollectionItems(
      ctx.maps.ingredientPriceHistory,
      historyEntries.map((h) => h.id)
    );
    ctx.emitters.ingredients();
    ctx.emitters.ingredientPriceHistory();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${basePath}/ingredients/${ingredientId}`);
  }
}

export async function registerIngredientsPurchaseRecord(
  ctx: LedgerSessionCtx,
  input: IngredientPurchaseInput
): Promise<{
  updatedIngredientsCount: number;
  affectedProductsCount: number;
  totalSpentCents: number;
}> {
  const allRecipeItems = Array.from(ctx.maps.recipeItems.values());
  const currentCustomUnits = Array.from(ctx.maps.customUnits.values());
  const validation = validateBulkIngredientPurchase(
    input,
    ctx.maps.ingredients,
    allRecipeItems,
    currentCustomUnits
  );
  if (!validation.valid) throw new Error(validation.errors[0]);

  const basePath = `workspaces/${ctx.workspaceId}`;
  const now = Date.now();
  const nextIngredientsMap = new Map(ctx.maps.ingredients);
  const touchedIngredientIds = new Set<string>();
  const ops: LedgerBatchOp[] = [];
  const updatedIngredientsLocal: Ingredient[] = [];
  const createdHistoryLocal: IngredientPriceHistoryEntry[] = [];

  for (const line of validation.normalizedLines) {
    const existingIng = line.ingredient;
    touchedIngredientIds.add(existingIng.id);

    const nextIng: Ingredient = {
      ...existingIng,
      unit: line.unit,
      packageQuantity: line.packageQuantity,
      packagePriceCents: line.packagePriceCents,
      updatedAtMs: now,
    };
    nextIngredientsMap.set(existingIng.id, nextIng);
    updatedIngredientsLocal.push(nextIng);

    ops.push({
      kind: 'update',
      ref: doc(db, basePath, 'ingredients', existingIng.id),
      data: {
        name: existingIng.name,
        unit: line.unit,
        packageQuantity: line.packageQuantity,
        packagePriceCents: line.packagePriceCents,
        notes: existingIng.notes,
        updatedAt: serverTimestamp(),
      },
    });

    const historyRef = doc(collection(db, basePath, 'ingredientPriceHistory'));
    ops.push({
      kind: 'set',
      ref: historyRef,
      data: {
        ownerId: ctx.uid,
        ingredientId: existingIng.id,
        ingredientNameSnapshot: existingIng.name,
        unit: line.unit,
        packageQuantity: line.packageQuantity,
        packagePriceCents: line.packagePriceCents,
        recordedDate: validation.purchaseDate,
        notes: line.historyNotes,
        createdAt: serverTimestamp(),
      },
    });

    createdHistoryLocal.push({
      id: historyRef.id,
      ownerId: ctx.uid,
      ingredientId: existingIng.id,
      ingredientNameSnapshot: existingIng.name,
      unit: line.unit,
      packageQuantity: line.packageQuantity,
      packagePriceCents: line.packagePriceCents,
      recordedDate: validation.purchaseDate,
      notes: line.historyNotes,
      createdAtMs: now,
    });
  }

  const affectedProductIds = Array.from(
    new Set(allRecipeItems.filter((r) => touchedIngredientIds.has(r.ingredientId)).map((r) => r.productId))
  );

  const updatedProductsLocal: Product[] = [];
  const directAffectedKitIds = new Set<string>();
  const nextProductsMap = new Map(ctx.maps.products);
  const recipeLinesByProductId = new Map<string, RecipeItem[]>();
  for (const r of allRecipeItems) {
    const list = recipeLinesByProductId.get(r.productId);
    if (list) list.push(r);
    else recipeLinesByProductId.set(r.productId, [r]);
  }
  for (const prodId of affectedProductIds) {
    const prod = ctx.maps.products.get(prodId);
    if (!prod) continue;
    if (prod.isKit) {
      directAffectedKitIds.add(prodId);
      continue;
    }
    const prodLines = recipeLinesByProductId.get(prodId) ?? [];
    const summary = computeRecipeCostSummary(
      prodLines,
      nextIngredientsMap,
      prod.recipeYield ?? 1,
      currentCustomUnits
    );
    if (!summary.hasIncompatibleUnits && summary.missingIngredientsCount === 0) {
      ops.push({
        kind: 'update',
        ref: doc(db, basePath, 'products', prodId),
        data: {
          costPriceCents: summary.unitCostCents,
          updatedAt: serverTimestamp(),
        },
      });
      const nextProd: Product = {
        ...prod,
        costPriceCents: summary.unitCostCents,
        updatedAtMs: now,
      };
      nextProductsMap.set(prodId, nextProd);
      updatedProductsLocal.push(nextProd);
    }
  }

  const kitCascade = collectAffectedKitUpdates(
    ctx.maps,
    nextProductsMap,
    new Set(updatedProductsLocal.map((p) => p.id)),
    basePath,
    now,
    undefined,
    allRecipeItems,
    nextIngredientsMap,
    directAffectedKitIds
  );
  for (const kop of kitCascade.ops) {
    if (kop.kind !== 'delete') {
      ops.push(kop);
    }
  }

  try {
    await commitChunkedOps(ops);
    for (const ing of updatedIngredientsLocal) ctx.maps.ingredients.set(ing.id, ing);
    for (const entry of createdHistoryLocal) ctx.maps.ingredientPriceHistory.set(entry.id, entry);
    for (const prod of updatedProductsLocal) ctx.maps.products.set(prod.id, prod);
    for (const kp of kitCascade.updatedKitProducts) ctx.maps.products.set(kp.id, kp);
    for (const ki of kitCascade.updatedKitItems) ctx.maps.kitItems.set(ki.id, ki);

    ctx.emitters.ingredients();
    ctx.emitters.ingredientPriceHistory();
    if (updatedProductsLocal.length > 0 || kitCascade.updatedKitProducts.length > 0) {
      ctx.emitters.products();
    }
    if (kitCascade.updatedKitItems.length > 0) ctx.emitters.kitItems();

    const affectedUniqueCount = new Set([
      ...updatedProductsLocal.map((p) => p.id),
      ...kitCascade.updatedKitProducts.map((p) => p.id),
    ]).size;

    return {
      updatedIngredientsCount: updatedIngredientsLocal.length,
      affectedProductsCount: affectedUniqueCount,
      totalSpentCents: validation.totalSpentCents,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${basePath}/ingredients`);
  }
}

export async function createCustomerRecord(
  ctx: LedgerSessionCtx,
  input: CustomerInput
): Promise<string> {
  const check = validateCustomerInput(input);
  if (!check.valid) throw new Error(check.errors[0]);

  const ref = doc(collection(db, 'workspaces', ctx.workspaceId, 'customers'));
  try {
    await setDoc(ref, {
      ownerId: ctx.uid,
      ...check.sanitized,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const now = Date.now();
    ctx.maps.customers.set(ref.id, {
      id: ref.id,
      ownerId: ctx.uid,
      ...check.sanitized,
      createdAtMs: now,
      updatedAtMs: now,
    });
    ctx.emitters.customers();
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `workspaces/${ctx.workspaceId}/customers/${ref.id}`);
  }
}

export async function updateCustomerRecord(
  ctx: LedgerSessionCtx,
  customerId: string,
  input: CustomerInput
): Promise<void> {
  const check = validateCustomerInput(input);
  if (!check.valid) throw new Error(check.errors[0]);

  try {
    await updateDoc(doc(db, 'workspaces', ctx.workspaceId, 'customers', customerId), {
      ...check.sanitized,
      updatedAt: serverTimestamp(),
    });
    const existing = ctx.maps.customers.get(customerId);
    if (existing) {
      ctx.maps.customers.set(customerId, {
        ...existing,
        ...check.sanitized,
        updatedAtMs: Date.now(),
      });
      ctx.emitters.customers();
    }
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `workspaces/${ctx.workspaceId}/customers/${customerId}`
    );
  }
}

export async function deleteCustomerRecord(
  ctx: LedgerSessionCtx,
  customerId: string
): Promise<void> {
  try {
    await deleteDoc(doc(db, 'workspaces', ctx.workspaceId, 'customers', customerId));
    ctx.maps.customers.delete(customerId);
    ctx.emitters.customers();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.DELETE,
      `workspaces/${ctx.workspaceId}/customers/${customerId}`
    );
  }
}

async function resolveCustomerForSale(
  ctx: LedgerSessionCtx,
  customerId: string
): Promise<Customer | null> {
  const fromState = ctx.maps.customers.get(customerId);
  if (fromState) return fromState;
  try {
    const snap = await getDoc(doc(db, 'workspaces', ctx.workspaceId, 'customers', customerId));
    if (!snap.exists()) return null;
    const loaded = mapCustomerDoc(snap as unknown as QueryDocumentSnapshot<DocumentData>);
    ctx.maps.customers.set(loaded.id, loaded);
    ctx.emitters.customers();
    return loaded;
  } catch {
    return null;
  }
}

function resolveSaleItemsCost(
  maps: LedgerMaps,
  items: SaleInput['items']
): {
  itemPayloads: Array<{
    unitCostCents?: number;
    costSubtotalCents?: number;
  }>;
  hasAnyCost: boolean;
  costTotalCents: number;
} {
  let hasAnyCost = false;
  let costTotalCents = 0;

  const itemPayloads = items.map((item) => {
    const product = maps.products.get(item.productId);
    const resolvedUnitCost =
      typeof item.unitCostCents === 'number' && Number.isFinite(item.unitCostCents)
        ? Math.max(0, Math.round(item.unitCostCents))
        : product?.costPriceCents;

    if (resolvedUnitCost !== undefined && Number.isFinite(resolvedUnitCost)) {
      const safeUnitCost = Math.max(0, Math.round(resolvedUnitCost));
      const costSubtotalCents = calculateLineSubtotalCents(item.quantity, safeUnitCost);
      hasAnyCost = true;
      costTotalCents += costSubtotalCents;
      return { unitCostCents: safeUnitCost, costSubtotalCents };
    }

    return {};
  });

  return { itemPayloads, hasAnyCost, costTotalCents };
}

export async function createCreditSaleRecord(
  ctx: LedgerSessionCtx,
  input: SaleInput
): Promise<string> {
  const configuredMethods = Array.from(ctx.maps.paymentMethods.values());
  const check = validateSaleInput(input, configuredMethods.length > 0 ? configuredMethods : undefined);
  if (!check.valid) throw new Error(check.errors[0]);

  const customer = await resolveCustomerForSale(ctx, input.customerId);
  if (!customer) throw new Error('Cliente selecionado não encontrado.');

  const batch = writeBatch(db);
  const saleRef = doc(collection(db, 'workspaces', ctx.workspaceId, 'sales'));
  const sanitizedNotes = input.notes.trim().slice(0, BLUEPRINT_LIMITS.SALE_NOTES_MAX);
  const costInfo = resolveSaleItemsCost(ctx.maps, input.items);

  const saleData: Record<string, unknown> = {
    ownerId: ctx.uid,
    customerId: customer.id,
    customerNameSnapshot: customer.name.slice(0, BLUEPRINT_LIMITS.CUSTOMER_NAME_MAX),
    saleDate: input.saleDate,
    dueDate: input.dueDate,
    discountCents: check.discountCents,
    totalCents: check.totalCents,
    itemCount: input.items.length,
    status: 'open',
    notes: sanitizedNotes,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (costInfo.hasAnyCost) {
    saleData.costTotalCents = costInfo.costTotalCents;
  }

  batch.set(saleRef, saleData);

  input.items.forEach((item, index) => {
    const itemRef = doc(collection(db, 'workspaces', ctx.workspaceId, 'saleItems'));
    const subtotalCents = calculateLineSubtotalCents(item.quantity, item.unitPriceCents);
    const lineCost = costInfo.itemPayloads[index];
    const itemData: Record<string, unknown> = {
      ownerId: ctx.uid,
      saleId: saleRef.id,
      customerId: customer.id,
      productId: item.productId,
      productNameSnapshot: item.productNameSnapshot.trim().slice(0, BLUEPRINT_LIMITS.PRODUCT_NAME_MAX),
      unitSnapshot: item.unitSnapshot.trim().slice(0, BLUEPRINT_LIMITS.PRODUCT_UNIT_MAX),
      quantity: item.quantity,
      unitPriceCents: Math.round(item.unitPriceCents),
      subtotalCents,
      saleDate: input.saleDate,
      dueDate: input.dueDate,
      createdAt: serverTimestamp(),
    };
    if (lineCost.unitCostCents !== undefined && lineCost.costSubtotalCents !== undefined) {
      itemData.unitCostCents = lineCost.unitCostCents;
      itemData.costSubtotalCents = lineCost.costSubtotalCents;
    }
    batch.set(itemRef, itemData);
  });

  if (input.cashPayment && check.totalCents > 0) {
    const paymentRef = doc(collection(db, 'workspaces', ctx.workspaceId, 'payments'));
    batch.set(paymentRef, {
      ownerId: ctx.uid,
      customerId: customer.id,
      amountCents: check.totalCents,
      paymentDate: input.saleDate,
      method: input.cashPayment.method,
      notes: buildCashSalePaymentNotes(sanitizedNotes),
      createdAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
    return saleRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `workspaces/${ctx.workspaceId}/sales/${saleRef.id}`);
  }
}

export async function updateCreditSaleRecord(
  ctx: LedgerSessionCtx,
  saleId: string,
  input: SaleInput
): Promise<void> {
  const configuredMethods = Array.from(ctx.maps.paymentMethods.values());
  const check = validateSaleInput(input, configuredMethods.length > 0 ? configuredMethods : undefined);
  if (!check.valid) throw new Error(check.errors[0]);

  const existingSale = ctx.maps.sales.get(saleId);
  if (!existingSale) throw new Error('Venda não encontrada.');
  if (existingSale.status === 'cancelled') {
    throw new Error('Vendas canceladas não podem ser editadas.');
  }

  const customer = await resolveCustomerForSale(ctx, input.customerId);
  if (!customer) throw new Error('Cliente selecionado não encontrado.');

  const batch = writeBatch(db);
  const saleRef = doc(db, 'workspaces', ctx.workspaceId, 'sales', saleId);
  const sanitizedNotes = input.notes.trim().slice(0, BLUEPRINT_LIMITS.SALE_NOTES_MAX);
  const costInfo = resolveSaleItemsCost(ctx.maps, input.items);

  batch.update(saleRef, {
    customerId: customer.id,
    customerNameSnapshot: customer.name.slice(0, BLUEPRINT_LIMITS.CUSTOMER_NAME_MAX),
    saleDate: input.saleDate,
    dueDate: input.dueDate,
    discountCents: check.discountCents,
    costTotalCents: costInfo.hasAnyCost ? costInfo.costTotalCents : deleteField(),
    totalCents: check.totalCents,
    itemCount: input.items.length,
    notes: sanitizedNotes,
    updatedAt: serverTimestamp(),
  });

  const removedItemIds: string[] = [];
  for (const oldItem of Array.from(ctx.maps.saleItems.values()).filter((i) => i.saleId === saleId)) {
    removedItemIds.push(oldItem.id);
    batch.delete(doc(db, 'workspaces', ctx.workspaceId, 'saleItems', oldItem.id));
  }

  input.items.forEach((item, index) => {
    const itemRef = doc(collection(db, 'workspaces', ctx.workspaceId, 'saleItems'));
    const subtotalCents = calculateLineSubtotalCents(item.quantity, item.unitPriceCents);
    const lineCost = costInfo.itemPayloads[index];
    const itemData: Record<string, unknown> = {
      ownerId: ctx.uid,
      saleId,
      customerId: customer.id,
      productId: item.productId,
      productNameSnapshot: item.productNameSnapshot.trim().slice(0, BLUEPRINT_LIMITS.PRODUCT_NAME_MAX),
      unitSnapshot: item.unitSnapshot.trim().slice(0, BLUEPRINT_LIMITS.PRODUCT_UNIT_MAX),
      quantity: item.quantity,
      unitPriceCents: Math.round(item.unitPriceCents),
      subtotalCents,
      saleDate: input.saleDate,
      dueDate: input.dueDate,
      createdAt: serverTimestamp(),
    };
    if (lineCost.unitCostCents !== undefined && lineCost.costSubtotalCents !== undefined) {
      itemData.unitCostCents = lineCost.unitCostCents;
      itemData.costSubtotalCents = lineCost.costSubtotalCents;
    }
    batch.set(itemRef, itemData);
  });

  try {
    await batch.commit();
    pruneCollectionItems(ctx.maps.saleItems, removedItemIds);
    ctx.emitters.saleItems();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `workspaces/${ctx.workspaceId}/sales/${saleId}`);
  }
}

export async function cancelSaleRecord(workspaceId: string, saleId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'workspaces', workspaceId, 'sales', saleId), {
      status: 'cancelled',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `workspaces/${workspaceId}/sales/${saleId}`);
  }
}

export async function deleteSaleWithItemsRecord(
  ctx: LedgerSessionCtx,
  saleId: string
): Promise<void> {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'workspaces', ctx.workspaceId, 'sales', saleId));
  const removedItemIds: string[] = [];
  for (const item of Array.from(ctx.maps.saleItems.values()).filter((i) => i.saleId === saleId)) {
    removedItemIds.push(item.id);
    batch.delete(doc(db, 'workspaces', ctx.workspaceId, 'saleItems', item.id));
  }
  try {
    await batch.commit();
    ctx.maps.sales.delete(saleId);
    pruneCollectionItems(ctx.maps.saleItems, removedItemIds);
    ctx.emitters.sales();
    ctx.emitters.saleItems();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `workspaces/${ctx.workspaceId}/sales/${saleId}`);
  }
}

export async function createPaymentRecord(
  ctx: LedgerSessionCtx,
  input: PaymentInput
): Promise<void> {
  const configuredMethods = Array.from(ctx.maps.paymentMethods.values());
  const check = validatePaymentInput(input, configuredMethods.length > 0 ? configuredMethods : undefined);
  if (!check.valid) throw new Error(check.errors[0]);

  const ref = doc(collection(db, 'workspaces', ctx.workspaceId, 'payments'));
  try {
    await setDoc(ref, {
      ownerId: ctx.uid,
      ...check.sanitized,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `workspaces/${ctx.workspaceId}/payments/${ref.id}`);
  }
}

export async function deletePaymentRecord(
  ctx: LedgerSessionCtx,
  paymentId: string
): Promise<void> {
  try {
    await deleteDoc(doc(db, 'workspaces', ctx.workspaceId, 'payments', paymentId));
    ctx.maps.payments.delete(paymentId);
    ctx.emitters.payments();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `workspaces/${ctx.workspaceId}/payments/${paymentId}`);
  }
}

export async function seedSampleDataRecords(ctx: LedgerSessionCtx): Promise<void> {
  if (ctx.maps.products.size > 0 || ctx.maps.customers.size > 0) return;

  const batch = writeBatch(db);
  const today = getTodayISODate();
  const past15 = addDaysISO(today, -15);
  const past5 = addDaysISO(today, -5);
  const duePast = addDaysISO(today, -2);
  const dueFuture = addDaysISO(today, 15);
  const basePath = `workspaces/${ctx.workspaceId}`;

  const p1 = doc(collection(db, basePath, 'products'));
  const p2 = doc(collection(db, basePath, 'products'));
  const p3 = doc(collection(db, basePath, 'products'));

  batch.set(p1, {
    ownerId: ctx.uid,
    name: 'Café Torrado Especial 500g',
    sku: 'CAF-500',
    category: 'Mercearia',
    unit: 'pct',
    unitPriceCents: 2890,
    active: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(p2, {
    ownerId: ctx.uid,
    name: 'Azeite Extra Virgem 500ml',
    sku: 'AZE-500',
    category: 'Mercearia',
    unit: 'un',
    unitPriceCents: 4450,
    active: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(p3, {
    ownerId: ctx.uid,
    name: 'Queijo Minas Curado',
    sku: 'QUE-01',
    category: 'Frios',
    unit: 'kg',
    unitPriceCents: 6200,
    active: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const c1 = doc(collection(db, basePath, 'customers'));
  const c2 = doc(collection(db, basePath, 'customers'));

  batch.set(c1, {
    ownerId: ctx.uid,
    name: 'Mariana Oliveira Souza',
    phone: '(11) 98412-3309',
    document: '312.445.890-12',
    address: 'Rua das Acácias, 142 — Centro',
    notes: 'Acerto quinzenal via Pix.',
    creditLimitCents: 50000,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(c2, {
    ownerId: ctx.uid,
    name: 'Carlos Eduardo Mendes',
    phone: '(11) 97220-1184',
    document: '489.110.223-45',
    address: 'Av. Brasil, 890 — Jardim América',
    notes: 'Cliente mensalista.',
    creditLimitCents: 30000,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const s1 = doc(collection(db, basePath, 'sales'));
  const i1 = doc(collection(db, basePath, 'saleItems'));
  const i2 = doc(collection(db, basePath, 'saleItems'));
  batch.set(s1, {
    ownerId: ctx.uid,
    customerId: c1.id,
    customerNameSnapshot: 'Mariana Oliveira Souza',
    saleDate: past15,
    dueDate: dueFuture,
    totalCents: 10230,
    itemCount: 2,
    status: 'open',
    notes: 'Compra de reposição semanal',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(i1, {
    ownerId: ctx.uid,
    saleId: s1.id,
    customerId: c1.id,
    productId: p1.id,
    productNameSnapshot: 'Café Torrado Especial 500g',
    unitSnapshot: 'pct',
    quantity: 2,
    unitPriceCents: 2890,
    subtotalCents: 5780,
    saleDate: past15,
    dueDate: dueFuture,
    createdAt: serverTimestamp(),
  });
  batch.set(i2, {
    ownerId: ctx.uid,
    saleId: s1.id,
    customerId: c1.id,
    productId: p2.id,
    productNameSnapshot: 'Azeite Extra Virgem 500ml',
    unitSnapshot: 'un',
    quantity: 1,
    unitPriceCents: 4450,
    subtotalCents: 4450,
    saleDate: past15,
    dueDate: dueFuture,
    createdAt: serverTimestamp(),
  });

  const s2 = doc(collection(db, basePath, 'sales'));
  const i3 = doc(collection(db, basePath, 'saleItems'));
  batch.set(s2, {
    ownerId: ctx.uid,
    customerId: c2.id,
    customerNameSnapshot: 'Carlos Eduardo Mendes',
    saleDate: past5,
    dueDate: duePast,
    totalCents: 9300,
    itemCount: 1,
    status: 'open',
    notes: 'Encomenda de fim de semana',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(i3, {
    ownerId: ctx.uid,
    saleId: s2.id,
    customerId: c2.id,
    productId: p3.id,
    productNameSnapshot: 'Queijo Minas Curado',
    unitSnapshot: 'kg',
    quantity: 1.5,
    unitPriceCents: 6200,
    subtotalCents: 9300,
    saleDate: past5,
    dueDate: duePast,
    createdAt: serverTimestamp(),
  });

  const pay1 = doc(collection(db, basePath, 'payments'));
  batch.set(pay1, {
    ownerId: ctx.uid,
    customerId: c1.id,
    amountCents: 4000,
    paymentDate: past5,
    method: 'pix',
    notes: 'Abatimento parcial antecipado',
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${basePath}/seed`);
  }
}

export async function importWorkspaceBackupRecords(
  ctx: LedgerSessionCtx,
  backup: ParsedWorkspaceBackup,
  mode: 'skip_existing' | 'update_existing' = 'skip_existing'
): Promise<{
  importedCount: number;
  updatedCount: number;
  skippedCount: number;
}> {
  const basePath = `workspaces/${ctx.workspaceId}`;
  const now = Date.now();
  let importedCount = 0;
  let updatedCount = 0;
  let skippedCount = 0;
  const changedCollections = new Set<LedgerCollectionKey>();

  async function processWave<T extends { id: string }>(
    colName: LedgerCollectionKey,
    items: T[],
    existingMap: Map<string, T>,
    toPayload: (item: T, isUpdate: boolean) => Record<string, unknown>,
    toLocalItem: (item: T, existing: T | undefined) => T
  ) {
    const ops: LedgerBatchOp[] = [];
    const localUpdates: T[] = [];
    for (const item of items) {
      const existing = existingMap.get(item.id);
      const exists = Boolean(existing);
      if (exists && mode === 'skip_existing') {
        skippedCount += 1;
        continue;
      }

      const ref = doc(db, basePath, colName, item.id);
      if (exists && mode === 'update_existing') {
        const payload = toPayload(item, true);
        ops.push({
          kind: 'update',
          ref,
          data: {
            ...payload,
            updatedAt: serverTimestamp(),
          },
        });
        localUpdates.push(toLocalItem(item, existing));
        updatedCount += 1;
      } else {
        const payload = toPayload(item, false);
        const docData: Record<string, unknown> = {
          ownerId: ctx.uid,
          ...payload,
          createdAt: serverTimestamp(),
        };
        if (
          colName !== 'saleItems' &&
          colName !== 'payments' &&
          colName !== 'ingredientPriceHistory'
        ) {
          docData.updatedAt = serverTimestamp();
        }
        ops.push({
          kind: 'set',
          ref,
          data: docData,
        });
        localUpdates.push(toLocalItem(item, undefined));
        importedCount += 1;
      }
    }

    if (ops.length > 0) {
      await commitChunkedOps(ops);
      for (const localItem of localUpdates) {
        existingMap.set(localItem.id, localItem);
      }
      changedCollections.add(colName);
    }
  }

  // Onda 1: Categorias, Unidades, Formas de Pagamento e Insumos
  await processWave(
    'categories',
    backup.categories,
    ctx.maps.categories,
    (item) => ({ name: item.name }),
    (item, existing) => ({
      ...item,
      ownerId: existing?.ownerId ?? ctx.uid,
      createdAtMs: existing?.createdAtMs ?? now,
      updatedAtMs: now,
    })
  );
  await processWave(
    'customUnits',
    backup.customUnits,
    ctx.maps.customUnits,
    (item, isUpdate) => {
      const p: Record<string, unknown> = { code: item.code, label: item.label };
      if (item.conversionQuantity && item.conversionBaseUnit) {
        p.conversionQuantity = item.conversionQuantity;
        p.conversionBaseUnit = item.conversionBaseUnit;
      } else if (isUpdate) {
        p.conversionQuantity = deleteField();
        p.conversionBaseUnit = deleteField();
      }
      return p;
    },
    (item, existing) => ({
      ...item,
      ownerId: existing?.ownerId ?? ctx.uid,
      createdAtMs: existing?.createdAtMs ?? now,
      updatedAtMs: now,
    })
  );
  await processWave(
    'paymentMethods',
    backup.paymentMethods,
    ctx.maps.paymentMethods,
    (item) => ({
      code: item.code,
      label: item.label,
      active: item.active,
    }),
    (item, existing) => ({
      ...item,
      ownerId: existing?.ownerId ?? ctx.uid,
      createdAtMs: existing?.createdAtMs ?? now,
      updatedAtMs: now,
    })
  );
  await processWave(
    'ingredients',
    backup.ingredients,
    ctx.maps.ingredients,
    (item) => ({
      name: item.name,
      unit: item.unit,
      packageQuantity: item.packageQuantity,
      packagePriceCents: item.packagePriceCents,
      notes: item.notes,
    }),
    (item, existing) => ({
      ...item,
      ownerId: existing?.ownerId ?? ctx.uid,
      createdAtMs: existing?.createdAtMs ?? now,
      updatedAtMs: now,
    })
  );

  // Onda 2: Produtos
  await processWave(
    'products',
    backup.products,
    ctx.maps.products,
    (item, isUpdate) => {
      const p: Record<string, unknown> = {
        name: item.name,
        sku: item.sku,
        category: item.category,
        unit: item.unit,
        unitPriceCents: item.unitPriceCents,
        active: item.active,
        showInSales: item.showInSales,
      };
      if (item.costPriceCents !== undefined) p.costPriceCents = item.costPriceCents;
      else if (isUpdate) p.costPriceCents = deleteField();

      if (item.recipeYield !== undefined) p.recipeYield = item.recipeYield;
      else if (isUpdate) p.recipeYield = deleteField();

      if (item.recipeNotes !== undefined) p.recipeNotes = item.recipeNotes;
      else if (isUpdate) p.recipeNotes = deleteField();

      if (item.recipeCompleted !== undefined) p.recipeCompleted = item.recipeCompleted;
      else if (isUpdate) p.recipeCompleted = deleteField();

      if (item.isKit !== undefined) p.isKit = item.isKit;
      else if (isUpdate) p.isKit = deleteField();

      if (item.kitPricingMode !== undefined) p.kitPricingMode = item.kitPricingMode;
      else if (isUpdate) p.kitPricingMode = deleteField();

      return p;
    },
    (item, existing) => ({
      ...item,
      ownerId: existing?.ownerId ?? ctx.uid,
      createdAtMs: existing?.createdAtMs ?? now,
      updatedAtMs: now,
    })
  );

  // Onda 3: Receitas, Kits e Cotações
  await processWave(
    'recipeItems',
    backup.recipeItems,
    ctx.maps.recipeItems,
    (item) => ({
      productId: item.productId,
      ingredientId: item.ingredientId,
      ingredientNameSnapshot: item.ingredientNameSnapshot,
      quantity: item.quantity,
      unit: item.unit,
    }),
    (item, existing) => ({
      ...item,
      ownerId: existing?.ownerId ?? ctx.uid,
      createdAtMs: existing?.createdAtMs ?? now,
      updatedAtMs: now,
    })
  );
  await processWave(
    'kitItems',
    backup.kitItems,
    ctx.maps.kitItems,
    (item) => ({
      kitProductId: item.kitProductId,
      componentProductId: item.componentProductId,
      componentProductNameSnapshot: item.componentProductNameSnapshot,
      componentUnitSnapshot: item.componentUnitSnapshot,
      quantity: item.quantity,
    }),
    (item, existing) => ({
      ...item,
      ownerId: existing?.ownerId ?? ctx.uid,
      createdAtMs: existing?.createdAtMs ?? now,
      updatedAtMs: now,
    })
  );
  await processWave(
    'ingredientPriceHistory',
    backup.ingredientPriceHistory,
    ctx.maps.ingredientPriceHistory,
    (item) => ({
      ingredientId: item.ingredientId,
      ingredientNameSnapshot: item.ingredientNameSnapshot,
      unit: item.unit,
      packageQuantity: item.packageQuantity,
      packagePriceCents: item.packagePriceCents,
      recordedDate: item.recordedDate,
      notes: item.notes,
    }),
    (item, existing) => ({
      ...item,
      ownerId: existing?.ownerId ?? ctx.uid,
      createdAtMs: existing?.createdAtMs ?? now,
    })
  );

  // Onda 4: Clientes
  await processWave(
    'customers',
    backup.customers,
    ctx.maps.customers,
    (item, isUpdate) => {
      const p: Record<string, unknown> = {
        name: item.name,
        phone: item.phone,
        document: item.document,
        address: item.address,
        notes: item.notes,
        creditLimitCents: item.creditLimitCents,
      };
      if (item.lastContactDate) p.lastContactDate = item.lastContactDate;
      else if (isUpdate) p.lastContactDate = deleteField();

      if (item.lastContactNote) p.lastContactNote = item.lastContactNote;
      else if (isUpdate) p.lastContactNote = deleteField();
      return p;
    },
    (item, existing) => ({
      ...item,
      ownerId: existing?.ownerId ?? ctx.uid,
      createdAtMs: existing?.createdAtMs ?? now,
      updatedAtMs: now,
    })
  );

  // Onda 5: Vendas
  await processWave(
    'sales',
    backup.sales,
    ctx.maps.sales,
    (item) => ({
      customerId: item.customerId,
      customerNameSnapshot: item.customerNameSnapshot,
      saleDate: item.saleDate,
      dueDate: item.dueDate,
      discountCents: item.discountCents,
      totalCents: item.totalCents,
      itemCount: item.itemCount,
      notes: item.notes,
    }),
    (item, existing) => ({
      ...item,
      ownerId: existing?.ownerId ?? ctx.uid,
      createdAtMs: existing?.createdAtMs ?? now,
      updatedAtMs: now,
    })
  );

  // Onda 6: Itens de venda e Pagamentos
  await processWave(
    'saleItems',
    backup.saleItems,
    ctx.maps.saleItems,
    (item, isUpdate) => {
      const p: Record<string, unknown> = {
        saleId: item.saleId,
        customerId: item.customerId,
        productId: item.productId,
        productNameSnapshot: item.productNameSnapshot,
        unitSnapshot: item.unitSnapshot,
        quantity: item.quantity,
        unitPriceCents: item.unitPriceCents,
        subtotalCents: item.subtotalCents,
        saleDate: item.saleDate,
        dueDate: item.dueDate,
      };
      if (item.unitCostCents !== undefined) p.unitCostCents = item.unitCostCents;
      else if (isUpdate) p.unitCostCents = deleteField();

      if (item.costSubtotalCents !== undefined) p.costSubtotalCents = item.costSubtotalCents;
      else if (isUpdate) p.costSubtotalCents = deleteField();
      return p;
    },
    (item, existing) => ({
      ...item,
      ownerId: existing?.ownerId ?? ctx.uid,
      createdAtMs: existing?.createdAtMs ?? now,
    })
  );
  await processWave(
    'payments',
    backup.payments,
    ctx.maps.payments,
    (item) => ({
      customerId: item.customerId,
      amountCents: item.amountCents,
      paymentDate: item.paymentDate,
      method: item.method,
      notes: item.notes,
    }),
    (item, existing) => ({
      ...item,
      ownerId: existing?.ownerId ?? ctx.uid,
      createdAtMs: existing?.createdAtMs ?? now,
    })
  );

  if (changedCollections.has('categories')) ctx.emitters.categories();
  if (changedCollections.has('customUnits')) ctx.emitters.customUnits();
  if (changedCollections.has('paymentMethods')) ctx.emitters.paymentMethods();
  if (changedCollections.has('ingredients')) ctx.emitters.ingredients();
  if (changedCollections.has('products')) ctx.emitters.products();
  if (changedCollections.has('recipeItems')) ctx.emitters.recipeItems();
  if (changedCollections.has('kitItems')) ctx.emitters.kitItems();
  if (changedCollections.has('ingredientPriceHistory')) ctx.emitters.ingredientPriceHistory();
  if (changedCollections.has('customers')) ctx.emitters.customers();
  if (changedCollections.has('sales')) ctx.emitters.sales();
  if (changedCollections.has('saleItems')) ctx.emitters.saleItems();
  if (changedCollections.has('payments')) ctx.emitters.payments();

  return { importedCount, updatedCount, skippedCount };
}
