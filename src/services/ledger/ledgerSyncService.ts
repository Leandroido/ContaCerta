/**
 * Serviço de sincronização em tempo real, paginação sob demanda e leitura completa do livro-razão no Firestore.
 */
import {
  collection,
  documentId,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  startAfter,
  where,
  type DocumentData,
  type Query,
  type QueryDocumentSnapshot,
  type QuerySnapshot,
} from 'firebase/firestore';
import { createFirestoreError, db, handleFirestoreError, OperationType } from '@/src/services/firebase';
import {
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
  type LedgerCollectionKey,
} from '@/src/services/firestoreMappers';
import type {
  Customer,
  CustomUnit,
  Ingredient,
  IngredientPriceHistoryEntry,
  KitItem,
  Payment,
  Product,
  ProductCategory,
  RecipeItem,
  Sale,
  SaleItem,
  WorkspacePaymentMethod,
} from '@/src/types/ledger';
import {
  FIRESTORE_MAX_PAGES,
  FIRESTORE_PAGE_SIZE,
  mergeCollectionPage,
  upsertCollectionItems,
} from '@/src/utils/collectionSync';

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

export interface SubscriptionParams {
  workspaceId: string;
  maps: LedgerMaps;
  emitters: LedgerEmitters;
  cursorsMap: Map<string, QueryDocumentSnapshot<DocumentData>>;
  isStale: () => boolean;
  onCollectionLoaded: (key: LedgerCollectionKey) => void;
  onTailSyncDelta: (delta: number) => void;
  onTruncatedHistory: (truncated: boolean) => void;
  onError: (err: Error) => void;
  includeProductionCatalogs?: boolean;
}

/** Cria a estrutura inicial vazia de mapas em memória por coleção. */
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

function attachCollectionGroupSubscriptions(
  params: SubscriptionParams,
  configs: Array<{
    collectionName: LedgerCollectionKey;
    recentOrderField: 'updatedAt' | 'createdAt';
    autoPaginate?: boolean;
  }>
): () => void {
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

  const descriptorByKey = {
    products: { map: params.maps.products, mapper: mapProductDoc, emit: params.emitters.products },
    categories: { map: params.maps.categories, mapper: mapCategoryDoc, emit: params.emitters.categories },
    customUnits: { map: params.maps.customUnits, mapper: mapCustomUnitDoc, emit: params.emitters.customUnits },
    paymentMethods: {
      map: params.maps.paymentMethods,
      mapper: mapPaymentMethodDoc,
      emit: params.emitters.paymentMethods,
    },
    ingredients: { map: params.maps.ingredients, mapper: mapIngredientDoc, emit: params.emitters.ingredients },
    recipeItems: { map: params.maps.recipeItems, mapper: mapRecipeItemDoc, emit: params.emitters.recipeItems },
    kitItems: { map: params.maps.kitItems, mapper: mapKitItemDoc, emit: params.emitters.kitItems },
    customers: { map: params.maps.customers, mapper: mapCustomerDoc, emit: params.emitters.customers },
    sales: { map: params.maps.sales, mapper: mapSaleDoc, emit: params.emitters.sales },
    saleItems: { map: params.maps.saleItems, mapper: mapSaleItemDoc, emit: params.emitters.saleItems },
    payments: { map: params.maps.payments, mapper: mapPaymentDoc, emit: params.emitters.payments },
  };

  const unsubs = configs.map((cfg) => {
    const desc = descriptorByKey[cfg.collectionName as keyof typeof descriptorByKey];
    return setupPagedSubscription({
      collectionName: cfg.collectionName,
      recentOrderField: cfg.recentOrderField,
      map: desc.map as Map<string, { id: string }>,
      mapper: desc.mapper as (d: QueryDocumentSnapshot<DocumentData>) => { id: string },
      emit: desc.emit,
      autoPaginate: cfg.autoPaginate,
    });
  });

  return () => {
    cancelled = true;
    for (const unsub of unsubs) {
      unsub();
    }
  };
}

/**
 * Inscreve os listeners em tempo real da empresa ativa.
 * Quando `includeProductionCatalogs` é `false`, adia `ingredients`, `recipeItems` e `kitItems`
 * para evitar leituras desnecessárias enquanto o usuário opera apenas Visão Geral, Vendas ou Clientes.
 */
export function subscribeWorkspaceCollections(params: SubscriptionParams): () => void {
  const coreConfigs: Array<{
    collectionName: LedgerCollectionKey;
    recentOrderField: 'updatedAt' | 'createdAt';
    autoPaginate?: boolean;
  }> = [
    { collectionName: 'products', recentOrderField: 'updatedAt' },
    { collectionName: 'categories', recentOrderField: 'updatedAt' },
    { collectionName: 'customUnits', recentOrderField: 'updatedAt' },
    { collectionName: 'paymentMethods', recentOrderField: 'updatedAt' },
    { collectionName: 'customers', recentOrderField: 'updatedAt' },
    { collectionName: 'sales', recentOrderField: 'updatedAt', autoPaginate: false },
    { collectionName: 'saleItems', recentOrderField: 'createdAt', autoPaginate: false },
    { collectionName: 'payments', recentOrderField: 'createdAt', autoPaginate: false },
  ];

  if (params.includeProductionCatalogs !== false) {
    coreConfigs.push(
      { collectionName: 'ingredients', recentOrderField: 'updatedAt' },
      { collectionName: 'recipeItems', recentOrderField: 'updatedAt' },
      { collectionName: 'kitItems', recentOrderField: 'updatedAt' }
    );
  }

  return attachCollectionGroupSubscriptions(params, coreConfigs);
}

/** Inscreve sob demanda apenas as coleções de produção (`ingredients`, `recipeItems` e `kitItems`). */
export function subscribeProductionCatalogCollections(params: SubscriptionParams): () => void {
  return attachCollectionGroupSubscriptions(params, [
    { collectionName: 'ingredients', recentOrderField: 'updatedAt' },
    { collectionName: 'recipeItems', recentOrderField: 'updatedAt' },
    { collectionName: 'kitItems', recentOrderField: 'updatedAt' },
  ]);
}

/** Busca todas as páginas de todas as coleções da empresa para sincronização completa ou backup. */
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

/** Busca o histórico de preços de um ingrediente específico ou de toda a empresa sob demanda. */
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

/** Carrega a próxima página de vendas, itens vendidos e pagamentos antigos quando houver histórico truncado. */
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
