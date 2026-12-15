import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  Timestamp,
  updateDoc,
  writeBatch,
  type DocumentData,
  type Query,
  type QueryDocumentSnapshot,
  type QuerySnapshot,
} from 'firebase/firestore';
import { useAuth } from '@/src/context/AuthContext';
import {
  FIRESTORE_MAX_PAGES,
  FIRESTORE_PAGE_SIZE,
  mergeCollectionPage,
  pruneCollectionItems,
  upsertCollectionItems,
} from '@/src/lib/collectionSync';
import { createFirestoreError, db, handleFirestoreError, OperationType } from '@/src/lib/firebase';
import {
  addDaysISO,
  BLUEPRINT_LIMITS,
  buildCashSalePaymentNotes,
  calculateLineSubtotalCents,
  canEditWorkspaceData,
  computeCustomerBalances,
  computeKitPricingSummary,
  computeRecipeCostSummary,
  DEFAULT_BASIC_UNITS,
  DEFAULT_CATEGORY_NAMES,
  DEFAULT_PAYMENT_METHODS,
  getTodayISODate,
  isValidKitPricingMode,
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
} from '@/src/lib/ledger';
import {
  validateBulkIngredientPurchase,
  type IngredientPurchaseInput,
} from '@/src/lib/ingredientAnalytics';
import type {
  Customer,
  CustomerBalanceSummary,
  CustomerInput,
  CustomUnit,
  CustomUnitInput,
  Ingredient,
  IngredientInput,
  IngredientPriceHistoryEntry,
  KitItem,
  KitItemInput,
  KitPricingMode,
  MeasureUnit,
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
  WorkspaceRole,
} from '@/src/types/ledger';

const RECENT_ACTIVITY_LIMIT = 100;

function timestampToMs(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (val && typeof val === 'object' && 'toMillis' in val && typeof (val as { toMillis: () => number }).toMillis === 'function') {
    return (val as { toMillis: () => number }).toMillis();
  }
  return Date.now();
}

function mapProductDoc(d: QueryDocumentSnapshot<DocumentData>): Product {
  const data = d.data();
  const product: Product = {
    id: d.id,
    ownerId: String(data.ownerId ?? ''),
    name: String(data.name ?? ''),
    sku: String(data.sku ?? ''),
    category: String(data.category ?? 'Geral'),
    unit: String(data.unit ?? 'un'),
    unitPriceCents: Number(data.unitPriceCents ?? 0),
    active: Boolean(data.active),
    showInSales: typeof data.showInSales === 'boolean' ? data.showInSales : true,
    createdAtMs: timestampToMs(data.createdAt),
    updatedAtMs: timestampToMs(data.updatedAt),
  };
  if (typeof data.costPriceCents === 'number' && Number.isFinite(data.costPriceCents)) {
    product.costPriceCents = Math.round(data.costPriceCents);
  }
  if (typeof data.recipeYield === 'number' && Number.isFinite(data.recipeYield) && data.recipeYield > 0) {
    product.recipeYield = Number(data.recipeYield);
  }
  if (typeof data.recipeNotes === 'string' && data.recipeNotes.trim()) {
    product.recipeNotes = data.recipeNotes;
  }
  if (typeof data.recipeCompleted === 'boolean') {
    product.recipeCompleted = data.recipeCompleted;
  }
  if (typeof data.isKit === 'boolean') {
    product.isKit = data.isKit;
  }
  if (typeof data.kitPricingMode === 'string' && isValidKitPricingMode(data.kitPricingMode)) {
    product.kitPricingMode = data.kitPricingMode;
  }
  return product;
}

function mapCustomUnitDoc(d: QueryDocumentSnapshot<DocumentData>): CustomUnit {
  const data = d.data();
  return {
    id: d.id,
    ownerId: String(data.ownerId ?? ''),
    code: String(data.code ?? '').trim(),
    label: String(data.label ?? data.code ?? '').trim(),
    createdAtMs: timestampToMs(data.createdAt),
    updatedAtMs: timestampToMs(data.updatedAt),
  };
}

function mapCategoryDoc(d: QueryDocumentSnapshot<DocumentData>): ProductCategory {
  const data = d.data();
  return {
    id: d.id,
    ownerId: String(data.ownerId ?? ''),
    name: String(data.name ?? '').trim(),
    createdAtMs: timestampToMs(data.createdAt),
    updatedAtMs: timestampToMs(data.updatedAt),
  };
}

function mapPaymentMethodDoc(d: QueryDocumentSnapshot<DocumentData>): WorkspacePaymentMethod {
  const data = d.data();
  return {
    id: d.id,
    ownerId: String(data.ownerId ?? ''),
    code: String(data.code ?? '').trim(),
    label: String(data.label ?? data.code ?? '').trim(),
    active: typeof data.active === 'boolean' ? data.active : true,
    createdAtMs: timestampToMs(data.createdAt),
    updatedAtMs: timestampToMs(data.updatedAt),
  };
}

function mapIngredientDoc(d: QueryDocumentSnapshot<DocumentData>): Ingredient {
  const data = d.data();
  const rawUnit = String(data.unit ?? 'un');
  const unit: MeasureUnit = isValidMeasureUnit(rawUnit) ? rawUnit : 'un';
  return {
    id: d.id,
    ownerId: String(data.ownerId ?? ''),
    name: String(data.name ?? ''),
    unit,
    packageQuantity: Number(data.packageQuantity ?? 1),
    packagePriceCents: Number(data.packagePriceCents ?? 0),
    notes: String(data.notes ?? ''),
    createdAtMs: timestampToMs(data.createdAt),
    updatedAtMs: timestampToMs(data.updatedAt),
  };
}

function mapIngredientPriceHistoryDoc(d: QueryDocumentSnapshot<DocumentData>): IngredientPriceHistoryEntry {
  const data = d.data();
  const rawUnit = String(data.unit ?? 'un');
  const unit: MeasureUnit = isValidMeasureUnit(rawUnit) ? rawUnit : 'un';
  return {
    id: d.id,
    ownerId: String(data.ownerId ?? ''),
    ingredientId: String(data.ingredientId ?? ''),
    ingredientNameSnapshot: String(data.ingredientNameSnapshot ?? ''),
    unit,
    packageQuantity: Number(data.packageQuantity ?? 1),
    packagePriceCents: Number(data.packagePriceCents ?? 0),
    recordedDate: String(data.recordedDate ?? ''),
    notes: String(data.notes ?? ''),
    createdAtMs: timestampToMs(data.createdAt),
  };
}

function mapRecipeItemDoc(d: QueryDocumentSnapshot<DocumentData>): RecipeItem {
  const data = d.data();
  const rawUnit = String(data.unit ?? 'un');
  const unit: MeasureUnit = isValidMeasureUnit(rawUnit) ? rawUnit : 'un';
  return {
    id: d.id,
    ownerId: String(data.ownerId ?? ''),
    productId: String(data.productId ?? ''),
    ingredientId: String(data.ingredientId ?? ''),
    ingredientNameSnapshot: String(data.ingredientNameSnapshot ?? ''),
    quantity: Number(data.quantity ?? 0),
    unit,
    createdAtMs: timestampToMs(data.createdAt),
    updatedAtMs: timestampToMs(data.updatedAt),
  };
}

function mapKitItemDoc(d: QueryDocumentSnapshot<DocumentData>): KitItem {
  const data = d.data();
  return {
    id: d.id,
    ownerId: String(data.ownerId ?? ''),
    kitProductId: String(data.kitProductId ?? ''),
    componentProductId: String(data.componentProductId ?? ''),
    componentProductNameSnapshot: String(data.componentProductNameSnapshot ?? ''),
    componentUnitSnapshot: String(data.componentUnitSnapshot ?? 'un'),
    quantity: Number(data.quantity ?? 1),
    createdAtMs: timestampToMs(data.createdAt),
    updatedAtMs: timestampToMs(data.updatedAt),
  };
}

function mapCustomerDoc(d: QueryDocumentSnapshot<DocumentData>): Customer {
  const data = d.data();
  return {
    id: d.id,
    ownerId: String(data.ownerId ?? ''),
    name: String(data.name ?? ''),
    phone: String(data.phone ?? ''),
    document: String(data.document ?? ''),
    address: String(data.address ?? ''),
    notes: String(data.notes ?? ''),
    creditLimitCents: Number(data.creditLimitCents ?? 0),
    createdAtMs: timestampToMs(data.createdAt),
    updatedAtMs: timestampToMs(data.updatedAt),
  };
}

function mapSaleDoc(d: QueryDocumentSnapshot<DocumentData>): Sale {
  const data = d.data();
  const sale: Sale = {
    id: d.id,
    ownerId: String(data.ownerId ?? ''),
    customerId: String(data.customerId ?? ''),
    customerNameSnapshot: String(data.customerNameSnapshot ?? ''),
    saleDate: String(data.saleDate ?? ''),
    dueDate: String(data.dueDate ?? ''),
    discountCents: Number(data.discountCents ?? 0),
    totalCents: Number(data.totalCents ?? 0),
    itemCount: Number(data.itemCount ?? 0),
    status: data.status === 'cancelled' ? 'cancelled' : 'open',
    notes: String(data.notes ?? ''),
    createdAtMs: timestampToMs(data.createdAt),
    updatedAtMs: timestampToMs(data.updatedAt),
  };
  if (typeof data.costTotalCents === 'number' && Number.isFinite(data.costTotalCents)) {
    sale.costTotalCents = Math.round(data.costTotalCents);
  }
  return sale;
}

function mapSaleItemDoc(d: QueryDocumentSnapshot<DocumentData>): SaleItem {
  const data = d.data();
  const item: SaleItem = {
    id: d.id,
    ownerId: String(data.ownerId ?? ''),
    saleId: String(data.saleId ?? ''),
    customerId: String(data.customerId ?? ''),
    productId: String(data.productId ?? ''),
    productNameSnapshot: String(data.productNameSnapshot ?? ''),
    unitSnapshot: String(data.unitSnapshot ?? 'un'),
    quantity: Number(data.quantity ?? 0),
    unitPriceCents: Number(data.unitPriceCents ?? 0),
    subtotalCents: Number(data.subtotalCents ?? 0),
    saleDate: String(data.saleDate ?? ''),
    dueDate: String(data.dueDate ?? ''),
    createdAtMs: timestampToMs(data.createdAt),
  };
  if (typeof data.unitCostCents === 'number' && Number.isFinite(data.unitCostCents)) {
    item.unitCostCents = Math.round(data.unitCostCents);
  }
  if (typeof data.costSubtotalCents === 'number' && Number.isFinite(data.costSubtotalCents)) {
    item.costSubtotalCents = Math.round(data.costSubtotalCents);
  }
  return item;
}

function mapPaymentDoc(d: QueryDocumentSnapshot<DocumentData>): Payment {
  const data = d.data();
  return {
    id: d.id,
    ownerId: String(data.ownerId ?? ''),
    customerId: String(data.customerId ?? ''),
    amountCents: Number(data.amountCents ?? 0),
    paymentDate: String(data.paymentDate ?? ''),
    method: (data.method as Payment['method']) ?? 'pix',
    notes: String(data.notes ?? ''),
    createdAtMs: timestampToMs(data.createdAt),
  };
}

function sortProducts(list: Product[]): Product[] {
  return list.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
}

function sortCustomUnits(list: CustomUnit[]): CustomUnit[] {
  return list.sort((a, b) => a.code.localeCompare(b.code, 'pt-BR', { sensitivity: 'base' }));
}

function sortCategories(list: ProductCategory[]): ProductCategory[] {
  return list.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' }));
}

function sortPaymentMethods(list: WorkspacePaymentMethod[]): WorkspacePaymentMethod[] {
  return list.sort((a, b) => a.label.localeCompare(b.label, 'pt-BR', { sensitivity: 'base' }));
}

function sortIngredients(list: Ingredient[]): Ingredient[] {
  return list.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' }));
}

function sortIngredientPriceHistory(list: IngredientPriceHistoryEntry[]): IngredientPriceHistoryEntry[] {
  return list.sort((a, b) => b.recordedDate.localeCompare(a.recordedDate) || b.createdAtMs - a.createdAtMs);
}

function sortRecipeItems(list: RecipeItem[]): RecipeItem[] {
  return list.sort(
    (a, b) =>
      a.ingredientNameSnapshot.localeCompare(b.ingredientNameSnapshot, 'pt-BR', { sensitivity: 'base' }) ||
      a.createdAtMs - b.createdAtMs
  );
}

function sortKitItems(list: KitItem[]): KitItem[] {
  return list.sort(
    (a, b) =>
      a.componentProductNameSnapshot.localeCompare(b.componentProductNameSnapshot, 'pt-BR', { sensitivity: 'base' }) ||
      a.createdAtMs - b.createdAtMs
  );
}

function sortCustomers(list: Customer[]): Customer[] {
  return list.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' }));
}

function sortSales(list: Sale[]): Sale[] {
  return list.sort((a, b) => b.saleDate.localeCompare(a.saleDate) || b.createdAtMs - a.createdAtMs);
}

function sortSaleItems(list: SaleItem[]): SaleItem[] {
  return list.sort((a, b) => b.saleDate.localeCompare(a.saleDate) || b.createdAtMs - a.createdAtMs);
}

function sortPayments(list: Payment[]): Payment[] {
  return list.sort((a, b) => b.paymentDate.localeCompare(a.paymentDate) || b.createdAtMs - a.createdAtMs);
}

type CollectionKey =
  | 'products'
  | 'categories'
  | 'customUnits'
  | 'paymentMethods'
  | 'ingredients'
  | 'ingredientPriceHistory'
  | 'recipeItems'
  | 'kitItems'
  | 'customers'
  | 'sales'
  | 'saleItems'
  | 'payments';

/**
 * Hook central de dados financeiros e operacionais da empresa ativa no Firestore.
 *
 * Responsabilidades:
 * - Assinatura paginada e em tempo real de produtos, categorias, unidades personalizadas,
 *   formas de pagamento, ingredientes, histórico de preços, receitas, kits, clientes, vendas,
 *   itens de venda e pagamentos.
 * - Mutações atômicas em lote (`writeBatch`) com recálculo em cascata para receitas e kits.
 * - Proteção contra criação duplicada concorrente (deduplicação em voo) e ressincronização
 *   automática dos custos de kits ao carregar os dados.
 */
export function useLedgerData(workspaceId: string | null, activeRole: WorkspaceRole) {
  const { authReady, user } = useAuth();
  const uid = user?.uid ?? null;
  const canEdit = canEditWorkspaceData(activeRole);

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<ProductCategory[]>([]);
  const [customUnits, setCustomUnits] = useState<CustomUnit[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<WorkspacePaymentMethod[]>([]);
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [ingredientPriceHistory, setIngredientPriceHistory] = useState<IngredientPriceHistoryEntry[]>([]);
  const [recipeItems, setRecipeItems] = useState<RecipeItem[]>([]);
  const [kitItems, setKitItems] = useState<KitItem[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [saleItems, setSaleItems] = useState<SaleItem[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [tailSyncCount, setTailSyncCount] = useState(0);
  const [manualSyncing, setManualSyncing] = useState(false);
  const [listenerError, setListenerError] = useState<Error | null>(null);

  const [loadedFlags, setLoadedFlags] = useState<Record<CollectionKey, boolean>>({
    products: false,
    categories: false,
    customUnits: false,
    paymentMethods: false,
    ingredients: false,
    ingredientPriceHistory: false,
    recipeItems: false,
    kitItems: false,
    customers: false,
    sales: false,
    saleItems: false,
    payments: false,
  });

  const epochRef = useRef(0);
  const autoSyncedEpochRef = useRef<number>(-1);
  const inFlightProductCreationsRef = useRef<Map<string, Promise<string>>>(new Map());
  const mapsRef = useRef({
    products: new Map<string, Product>(),
    categories: new Map<string, ProductCategory>(),
    customUnits: new Map<string, CustomUnit>(),
    paymentMethods: new Map<string, WorkspacePaymentMethod>(),
    ingredients: new Map<string, Ingredient>(),
    ingredientPriceHistory: new Map<string, IngredientPriceHistoryEntry>(),
    recipeItems: new Map<string, RecipeItem>(),
    kitItems: new Map<string, KitItem>(),
    customers: new Map<string, Customer>(),
    sales: new Map<string, Sale>(),
    saleItems: new Map<string, SaleItem>(),
    payments: new Map<string, Payment>(),
  });

  const emitProducts = useCallback(() => {
    setProducts(sortProducts(Array.from(mapsRef.current.products.values())));
  }, []);

  const emitCategories = useCallback(() => {
    setCategories(sortCategories(Array.from(mapsRef.current.categories.values())));
  }, []);

  const emitCustomUnits = useCallback(() => {
    setCustomUnits(sortCustomUnits(Array.from(mapsRef.current.customUnits.values())));
  }, []);

  const emitPaymentMethods = useCallback(() => {
    setPaymentMethods(sortPaymentMethods(Array.from(mapsRef.current.paymentMethods.values())));
  }, []);

  const emitIngredients = useCallback(() => {
    setIngredients(sortIngredients(Array.from(mapsRef.current.ingredients.values())));
  }, []);

  const emitIngredientPriceHistory = useCallback(() => {
    setIngredientPriceHistory(
      sortIngredientPriceHistory(Array.from(mapsRef.current.ingredientPriceHistory.values()))
    );
  }, []);

  const emitRecipeItems = useCallback(() => {
    setRecipeItems(sortRecipeItems(Array.from(mapsRef.current.recipeItems.values())));
  }, []);

  const emitKitItems = useCallback(() => {
    setKitItems(sortKitItems(Array.from(mapsRef.current.kitItems.values())));
  }, []);

  const emitCustomers = useCallback(() => {
    setCustomers(sortCustomers(Array.from(mapsRef.current.customers.values())));
  }, []);

  const emitSales = useCallback(() => {
    setSales(sortSales(Array.from(mapsRef.current.sales.values())));
  }, []);

  const emitSaleItems = useCallback(() => {
    setSaleItems(sortSaleItems(Array.from(mapsRef.current.saleItems.values())));
  }, []);

  const emitPayments = useCallback(() => {
    setPayments(sortPayments(Array.from(mapsRef.current.payments.values())));
  }, []);

  useEffect(() => {
    epochRef.current += 1;
    const currentEpoch = epochRef.current;

    mapsRef.current = {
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
    setTailSyncCount(0);
    setListenerError(null);

    if (!authReady || !uid || !workspaceId) {
      setProducts([]);
      setCategories([]);
      setCustomUnits([]);
      setPaymentMethods([]);
      setIngredients([]);
      setIngredientPriceHistory([]);
      setRecipeItems([]);
      setKitItems([]);
      setCustomers([]);
      setSales([]);
      setSaleItems([]);
      setPayments([]);
      setLoadedFlags({
        products: false,
        categories: false,
        customUnits: false,
        paymentMethods: false,
        ingredients: false,
        ingredientPriceHistory: false,
        recipeItems: false,
        kitItems: false,
        customers: false,
        sales: false,
        saleItems: false,
        payments: false,
      });
      return;
    }

    setLoadedFlags({
      products: false,
      categories: false,
      customUnits: false,
      paymentMethods: false,
      ingredients: false,
      ingredientPriceHistory: false,
      recipeItems: false,
      kitItems: false,
      customers: false,
      sales: false,
      saleItems: false,
      payments: false,
    });

    const basePath = `workspaces/${workspaceId}`;
    let cancelled = false;

    function setupPagedSubscription<T extends { id: string }>(opts: {
      collectionName: CollectionKey;
      recentOrderField: 'updatedAt' | 'createdAt';
      map: Map<string, T>;
      mapper: (d: QueryDocumentSnapshot<DocumentData>) => T;
      emit: () => void;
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
        if (cancelled || currentEpoch !== epochRef.current) return;
        const code =
          typeof err === 'object' && err !== null && 'code' in err ? String((err as { code?: unknown }).code) : '';
        if (code === 'permission-denied' && !retriedPermission) {
          retriedPermission = true;
          clearSubs();
          retryTimeoutId = window.setTimeout(() => {
            retryTimeoutId = null;
            if (!cancelled && currentEpoch === epochRef.current) {
              attachSubs();
            }
          }, 1800);
          return;
        }
        if ((code === 'unavailable' || code === 'aborted' || code === 'deadline-exceeded') && !retriedTransient) {
          retriedTransient = true;
          clearSubs();
          retryTimeoutId = window.setTimeout(() => {
            retryTimeoutId = null;
            if (!cancelled && currentEpoch === epochRef.current) {
              attachSubs();
            }
          }, 2000);
          return;
        }
        setListenerError(createFirestoreError(err, OperationType.LIST, `${basePath}/${opts.collectionName}`));
      }

      async function paginateRemainingPages(initialCursor: QueryDocumentSnapshot<DocumentData>) {
        if (tailLoading || tailLoaded || cancelled || currentEpoch !== epochRef.current) return;
        tailLoading = true;
        setTailSyncCount((c) => c + 1);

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
            if (cancelled || currentEpoch !== epochRef.current) return;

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
          if (!cancelled && currentEpoch === epochRef.current) {
            setListenerError(createFirestoreError(err, OperationType.LIST, `${basePath}/${opts.collectionName}`));
          }
        } finally {
          tailLoading = false;
          if (!cancelled && currentEpoch === epochRef.current) {
            setTailSyncCount((c) => Math.max(0, c - 1));
          }
        }
      }

      /**
       * Abre o listener auxiliar de alterações recentes apenas quando a coleção
       * atinge uma página completa (`FIRESTORE_PAGE_SIZE`), evitando dobrar o número
       * de streams `Listen` ativos em empresas menores.
       */
      function attachRecentSub() {
        if (unsubRecent) return;
        unsubRecent = onSnapshot(
          qRecent,
          (snap) => {
            if (cancelled || currentEpoch !== epochRef.current) return;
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
            if (cancelled || currentEpoch !== epochRef.current) return;
            const mapped = snap.docs.map(opts.mapper);
            page1Ids = mergeCollectionPage(opts.map, mapped, page1Ids);
            page1Loaded = true;
            opts.emit();
            setLoadedFlags((prev) => ({ ...prev, [opts.collectionName]: true }));

            if (snap.docs.length === FIRESTORE_PAGE_SIZE) {
              attachRecentSub();
              if (!tailLoaded && !tailLoading) {
                void paginateRemainingPages(snap.docs[snap.docs.length - 1]);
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
        map: mapsRef.current.products,
        mapper: mapProductDoc,
        emit: emitProducts,
      }),
      setupPagedSubscription({
        collectionName: 'categories',
        recentOrderField: 'updatedAt',
        map: mapsRef.current.categories,
        mapper: mapCategoryDoc,
        emit: emitCategories,
      }),
      setupPagedSubscription({
        collectionName: 'customUnits',
        recentOrderField: 'updatedAt',
        map: mapsRef.current.customUnits,
        mapper: mapCustomUnitDoc,
        emit: emitCustomUnits,
      }),
      setupPagedSubscription({
        collectionName: 'paymentMethods',
        recentOrderField: 'updatedAt',
        map: mapsRef.current.paymentMethods,
        mapper: mapPaymentMethodDoc,
        emit: emitPaymentMethods,
      }),
      setupPagedSubscription({
        collectionName: 'ingredients',
        recentOrderField: 'updatedAt',
        map: mapsRef.current.ingredients,
        mapper: mapIngredientDoc,
        emit: emitIngredients,
      }),
      setupPagedSubscription({
        collectionName: 'ingredientPriceHistory',
        recentOrderField: 'createdAt',
        map: mapsRef.current.ingredientPriceHistory,
        mapper: mapIngredientPriceHistoryDoc,
        emit: emitIngredientPriceHistory,
      }),
      setupPagedSubscription({
        collectionName: 'recipeItems',
        recentOrderField: 'updatedAt',
        map: mapsRef.current.recipeItems,
        mapper: mapRecipeItemDoc,
        emit: emitRecipeItems,
      }),
      setupPagedSubscription({
        collectionName: 'kitItems',
        recentOrderField: 'updatedAt',
        map: mapsRef.current.kitItems,
        mapper: mapKitItemDoc,
        emit: emitKitItems,
      }),
      setupPagedSubscription({
        collectionName: 'customers',
        recentOrderField: 'updatedAt',
        map: mapsRef.current.customers,
        mapper: mapCustomerDoc,
        emit: emitCustomers,
      }),
      setupPagedSubscription({
        collectionName: 'sales',
        recentOrderField: 'updatedAt',
        map: mapsRef.current.sales,
        mapper: mapSaleDoc,
        emit: emitSales,
      }),
      setupPagedSubscription({
        collectionName: 'saleItems',
        recentOrderField: 'createdAt',
        map: mapsRef.current.saleItems,
        mapper: mapSaleItemDoc,
        emit: emitSaleItems,
      }),
      setupPagedSubscription({
        collectionName: 'payments',
        recentOrderField: 'createdAt',
        map: mapsRef.current.payments,
        mapper: mapPaymentDoc,
        emit: emitPayments,
      }),
    ];

    return () => {
      cancelled = true;
      for (const unsub of unsubs) {
        unsub();
      }
    };
  }, [
    authReady,
    uid,
    workspaceId,
    emitProducts,
    emitCategories,
    emitCustomUnits,
    emitPaymentMethods,
    emitIngredients,
    emitIngredientPriceHistory,
    emitRecipeItems,
    emitKitItems,
    emitCustomers,
    emitSales,
    emitSaleItems,
    emitPayments,
  ]);

  const refreshFullHistory = useCallback(async (): Promise<void> => {
    if (!authReady || !uid || !workspaceId) return;
    const targetEpoch = epochRef.current;
    const basePath = `workspaces/${workspaceId}`;

    setManualSyncing(true);
    try {
      async function fetchAllPagesFor<T extends { id: string }>(
        collectionName: CollectionKey,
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

      const [
        nextProducts,
        nextCategories,
        nextCustomUnits,
        nextPaymentMethods,
        nextIngredients,
        nextIngredientPriceHistory,
        nextRecipeItems,
        nextKitItems,
        nextCustomers,
        nextSales,
        nextSaleItems,
        nextPayments,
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

      if (targetEpoch !== epochRef.current) return;

      mapsRef.current = {
        products: nextProducts,
        categories: nextCategories,
        customUnits: nextCustomUnits,
        paymentMethods: nextPaymentMethods,
        ingredients: nextIngredients,
        ingredientPriceHistory: nextIngredientPriceHistory,
        recipeItems: nextRecipeItems,
        kitItems: nextKitItems,
        customers: nextCustomers,
        sales: nextSales,
        saleItems: nextSaleItems,
        payments: nextPayments,
      };
      emitProducts();
      emitCategories();
      emitCustomUnits();
      emitPaymentMethods();
      emitIngredients();
      emitIngredientPriceHistory();
      emitRecipeItems();
      emitKitItems();
      emitCustomers();
      emitSales();
      emitSaleItems();
      emitPayments();
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, `${basePath}/full-history`);
    } finally {
      if (targetEpoch === epochRef.current) {
        setManualSyncing(false);
      }
    }
  }, [
    authReady,
    uid,
    workspaceId,
    emitProducts,
    emitCategories,
    emitCustomUnits,
    emitPaymentMethods,
    emitIngredients,
    emitIngredientPriceHistory,
    emitRecipeItems,
    emitKitItems,
    emitCustomers,
    emitSales,
    emitSaleItems,
    emitPayments,
  ]);

  const loading =
    Boolean(uid && workspaceId) &&
    (!loadedFlags.products ||
      !loadedFlags.categories ||
      !loadedFlags.customUnits ||
      !loadedFlags.paymentMethods ||
      !loadedFlags.ingredients ||
      !loadedFlags.ingredientPriceHistory ||
      !loadedFlags.recipeItems ||
      !loadedFlags.kitItems ||
      !loadedFlags.customers ||
      !loadedFlags.sales ||
      !loadedFlags.saleItems ||
      !loadedFlags.payments);

  const syncingHistory = manualSyncing || tailSyncCount > 0;
  const hasLargeHistory =
    products.length >= FIRESTORE_PAGE_SIZE ||
    categories.length >= FIRESTORE_PAGE_SIZE ||
    customUnits.length >= FIRESTORE_PAGE_SIZE ||
    paymentMethods.length >= FIRESTORE_PAGE_SIZE ||
    ingredients.length >= FIRESTORE_PAGE_SIZE ||
    ingredientPriceHistory.length >= FIRESTORE_PAGE_SIZE ||
    recipeItems.length >= FIRESTORE_PAGE_SIZE ||
    kitItems.length >= FIRESTORE_PAGE_SIZE ||
    customers.length >= FIRESTORE_PAGE_SIZE ||
    sales.length >= FIRESTORE_PAGE_SIZE ||
    saleItems.length >= FIRESTORE_PAGE_SIZE ||
    payments.length >= FIRESTORE_PAGE_SIZE;

  const todayIso = getTodayISODate();

  const customerBalances: CustomerBalanceSummary[] = useMemo(
    () => computeCustomerBalances(customers, sales, saleItems, payments, todayIso),
    [customers, sales, saleItems, payments, todayIso]
  );

  function assertCanEdit() {
    if (!uid || !workspaceId) throw new Error('Sessão ou empresa não carregada.');
    if (!canEdit) throw new Error('Seu perfil é somente leitura nesta empresa.');
  }

  async function resolveCustomerForSale(customerId: string): Promise<Customer | null> {
    const fromState = customers.find((c) => c.id === customerId) ?? mapsRef.current.customers.get(customerId);
    if (fromState) return fromState;
    if (!workspaceId) return null;
    try {
      const snap = await getDoc(doc(db, 'workspaces', workspaceId, 'customers', customerId));
      if (!snap.exists()) return null;
      const data = snap.data();
      const loaded: Customer = {
        id: snap.id,
        ownerId: String(data.ownerId ?? ''),
        name: String(data.name ?? ''),
        phone: String(data.phone ?? ''),
        document: String(data.document ?? ''),
        address: String(data.address ?? ''),
        notes: String(data.notes ?? ''),
        creditLimitCents: Number(data.creditLimitCents ?? 0),
        createdAtMs: timestampToMs(data.createdAt),
        updatedAtMs: timestampToMs(data.updatedAt),
      };
      mapsRef.current.customers.set(loaded.id, loaded);
      emitCustomers();
      return loaded;
    } catch {
      return null;
    }
  }

  type LedgerBatchOp =
    | { kind: 'update'; ref: ReturnType<typeof doc>; data: Record<string, unknown> }
    | { kind: 'set'; ref: ReturnType<typeof doc>; data: Record<string, unknown> }
    | { kind: 'delete'; ref: ReturnType<typeof doc> };

  async function commitChunkedOps(ops: LedgerBatchOp[]): Promise<void> {
    for (let i = 0; i < ops.length; i += 400) {
      const chunk = ops.slice(i, i + 400);
      const batch = writeBatch(db);
      for (const op of chunk) {
        if (op.kind === 'update') {
          batch.update(op.ref, op.data);
        } else if (op.kind === 'set') {
          batch.set(op.ref, op.data);
        } else {
          batch.delete(op.ref);
        }
      }
      await batch.commit();
    }
  }

  function collectAffectedKitUpdates(
    nextProductsMap: Map<string, Product>,
    changedComponentIds: Set<string>,
    basePath: string,
    now: number,
    overrideKitItems?: KitItem[],
    overrideRecipeItems?: RecipeItem[],
    overrideIngredientsMap?: Map<string, Ingredient>,
    initialKitsToRecalc?: Set<string>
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

    const allKitItems = overrideKitItems ?? Array.from(mapsRef.current.kitItems.values());
    const allRecipeItems = overrideRecipeItems ?? Array.from(mapsRef.current.recipeItems.values());
    const activeIngredientsMap = overrideIngredientsMap ?? mapsRef.current.ingredients;
    const queue: string[] = Array.from(changedComponentIds);
    const recalcCountByKit = new Map<string, number>();

    function recalculateKit(kitId: string) {
      const count = recalcCountByKit.get(kitId) ?? 0;
      if (count >= 25) return;

      const kitProd = nextProductsMap.get(kitId);
      if (!kitProd || !kitProd.isKit) return;

      const kitLines = allKitItems.filter((k) => k.kitProductId === kitId);
      if (kitLines.length === 0) return;

      const kitRecipeLines = allRecipeItems.filter((r) => r.productId === kitId);
      const summary = computeKitPricingSummary(
        kitLines,
        nextProductsMap,
        kitProd.kitPricingMode ?? 'sum',
        kitRecipeLines,
        activeIngredientsMap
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
      const directParentKitIds = new Set<string>();

      for (const item of allKitItems) {
        if (item.componentProductId !== changedId) continue;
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

  useEffect(() => {
    if (!canEdit || !workspaceId || loading) return;
    if (autoSyncedEpochRef.current === epochRef.current) return;

    const allKitItems = Array.from(mapsRef.current.kitItems.values());
    if (allKitItems.length === 0) return;

    const allRecipeItems = Array.from(mapsRef.current.recipeItems.values());
    const kitProducts = Array.from(mapsRef.current.products.values()).filter((p) => p.isKit);
    if (kitProducts.length === 0) return;

    const updatesToApply: Array<{ kitId: string; newCostPriceCents?: number }> = [];

    for (const kitProd of kitProducts) {
      const kitLines = allKitItems.filter((k) => k.kitProductId === kitProd.id);
      if (kitLines.length === 0) continue;
      const kitRecipeLines = allRecipeItems.filter((r) => r.productId === kitProd.id);
      const summary = computeKitPricingSummary(
        kitLines,
        mapsRef.current.products,
        kitProd.kitPricingMode ?? 'sum',
        kitRecipeLines,
        mapsRef.current.ingredients
      );
      if (summary.costPriceCents !== kitProd.costPriceCents) {
        updatesToApply.push({ kitId: kitProd.id, newCostPriceCents: summary.costPriceCents });
      }
    }

    autoSyncedEpochRef.current = epochRef.current;
    if (updatesToApply.length === 0) return;

    for (const update of updatesToApply) {
      const existing = mapsRef.current.products.get(update.kitId);
      if (existing) {
        mapsRef.current.products.set(update.kitId, {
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

    commitChunkedOps(ops).catch((err) => {
      console.warn('Auto-sync kit costs notice:', err);
    });
  }, [
    canEdit,
    workspaceId,
    loading,
    loadedFlags.products,
    loadedFlags.kitItems,
    loadedFlags.recipeItems,
    loadedFlags.ingredients,
    emitProducts,
  ]);

  async function createCustomUnit(input: CustomUnitInput): Promise<CustomUnit> {
    assertCanEdit();
    const check = validateCustomUnitInput(input, Array.from(mapsRef.current.customUnits.values()));
    if (!check.valid) {
      throw new Error(check.errors[0]);
    }

    const basePath = `workspaces/${workspaceId}`;
    const ref = doc(collection(db, basePath, 'customUnits'));
    try {
      await setDoc(ref, {
        ownerId: uid,
        code: check.sanitized.code,
        label: check.sanitized.label,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      const now = Date.now();
      const created: CustomUnit = {
        id: ref.id,
        ownerId: uid!,
        code: check.sanitized.code,
        label: check.sanitized.label,
        createdAtMs: now,
        updatedAtMs: now,
      };
      mapsRef.current.customUnits.set(ref.id, created);
      emitCustomUnits();
      return created;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `${basePath}/customUnits/${ref.id}`);
    }
  }

  /** Edita sigla/descrição de unidade personalizada no banco e propaga nova sigla para produtos/insumos/receitas vinculados. */
  async function updateCustomUnit(unitId: string, input: CustomUnitInput): Promise<void> {
    assertCanEdit();
    const existing = mapsRef.current.customUnits.get(unitId);
    if (!existing) throw new Error('Unidade personalizada não encontrada.');

    const check = validateCustomUnitInput(input, Array.from(mapsRef.current.customUnits.values()), unitId);
    if (!check.valid) {
      throw new Error(check.errors[0]);
    }

    const basePath = `workspaces/${workspaceId}`;
    const oldCodeLower = existing.code.trim().toLowerCase();
    const newCode = check.sanitized.code;
    const codeChanged = oldCodeLower !== newCode.trim().toLowerCase();
    const now = Date.now();

    const ops: LedgerBatchOp[] = [
      {
        kind: 'update',
        ref: doc(db, basePath, 'customUnits', unitId),
        data: {
          code: newCode,
          label: check.sanitized.label,
          updatedAt: serverTimestamp(),
        },
      },
    ];

    const updatedProductsLocal: Product[] = [];
    const updatedIngredientsLocal: Ingredient[] = [];
    const updatedRecipesLocal: RecipeItem[] = [];
    const updatedKitItemsLocal: KitItem[] = [];

    if (codeChanged) {
      for (const prod of mapsRef.current.products.values()) {
        if (prod.unit.trim().toLowerCase() === oldCodeLower) {
          ops.push({
            kind: 'update',
            ref: doc(db, basePath, 'products', prod.id),
            data: { unit: newCode, updatedAt: serverTimestamp() },
          });
          updatedProductsLocal.push({ ...prod, unit: newCode, updatedAtMs: now });
        }
      }
      for (const ing of mapsRef.current.ingredients.values()) {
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
      for (const rec of mapsRef.current.recipeItems.values()) {
        if (rec.unit.trim().toLowerCase() === oldCodeLower) {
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
          updatedRecipesLocal.push({ ...rec, unit: newCode, updatedAtMs: now });
        }
      }
      for (const ki of mapsRef.current.kitItems.values()) {
        if (ki.componentUnitSnapshot.trim().toLowerCase() === oldCodeLower) {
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
          updatedKitItemsLocal.push({ ...ki, componentUnitSnapshot: newCode, updatedAtMs: now });
        }
      }
    }

    try {
      await commitChunkedOps(ops);
      mapsRef.current.customUnits.set(unitId, {
        ...existing,
        code: newCode,
        label: check.sanitized.label,
        updatedAtMs: now,
      });
      for (const p of updatedProductsLocal) mapsRef.current.products.set(p.id, p);
      for (const i of updatedIngredientsLocal) mapsRef.current.ingredients.set(i.id, i);
      for (const r of updatedRecipesLocal) mapsRef.current.recipeItems.set(r.id, r);
      for (const k of updatedKitItemsLocal) mapsRef.current.kitItems.set(k.id, k);
      emitCustomUnits();
      if (updatedProductsLocal.length > 0) emitProducts();
      if (updatedIngredientsLocal.length > 0) emitIngredients();
      if (updatedRecipesLocal.length > 0) emitRecipeItems();
      if (updatedKitItemsLocal.length > 0) emitKitItems();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `${basePath}/customUnits/${unitId}`);
    }
  }

  /** Exclui uma unidade personalizada caso não esteja vinculada a produtos, ingredientes ou receitas. */
  async function deleteCustomUnit(unitId: string): Promise<void> {
    assertCanEdit();
    const existing = mapsRef.current.customUnits.get(unitId);
    if (!existing) return;

    const codeLower = existing.code.trim().toLowerCase();
    const usedInProducts = Array.from(mapsRef.current.products.values()).filter(
      (p) => p.unit.trim().toLowerCase() === codeLower
    ).length;
    const usedInIngredients = Array.from(mapsRef.current.ingredients.values()).filter(
      (i) => i.unit.trim().toLowerCase() === codeLower
    ).length;
    const usedInRecipes = Array.from(mapsRef.current.recipeItems.values()).filter(
      (r) => r.unit.trim().toLowerCase() === codeLower
    ).length;
    if (usedInProducts > 0 || usedInIngredients > 0 || usedInRecipes > 0) {
      throw new Error(
        `A unidade "${existing.code}" está em uso em ${usedInProducts + usedInIngredients + usedInRecipes} registro(s). Altere esses itens antes de excluir.`
      );
    }

    const basePath = `workspaces/${workspaceId}`;
    try {
      await deleteDoc(doc(db, basePath, 'customUnits', unitId));
      mapsRef.current.customUnits.delete(unitId);
      emitCustomUnits();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `${basePath}/customUnits/${unitId}`);
    }
  }

  /** Cadastra uma nova categoria editável na coleção `/categories` da empresa. */
  async function createCategory(input: ProductCategoryInput): Promise<ProductCategory> {
    assertCanEdit();
    const check = validateCategoryInput(input, Array.from(mapsRef.current.categories.values()));
    if (!check.valid) {
      throw new Error(check.errors[0]);
    }

    const basePath = `workspaces/${workspaceId}`;
    const ref = doc(collection(db, basePath, 'categories'));
    try {
      await setDoc(ref, {
        ownerId: uid,
        name: check.sanitized.name,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      const now = Date.now();
      const created: ProductCategory = {
        id: ref.id,
        ownerId: uid!,
        name: check.sanitized.name,
        createdAtMs: now,
        updatedAtMs: now,
      };
      mapsRef.current.categories.set(ref.id, created);
      emitCategories();
      return created;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `${basePath}/categories/${ref.id}`);
    }
  }

  /** Renomeia uma categoria no banco e atualiza todos os produtos vinculados a ela em lote. */
  async function updateCategory(categoryId: string, input: ProductCategoryInput): Promise<void> {
    assertCanEdit();
    const existing = mapsRef.current.categories.get(categoryId);
    if (!existing) throw new Error('Categoria não encontrada.');

    const check = validateCategoryInput(input, Array.from(mapsRef.current.categories.values()), categoryId);
    if (!check.valid) {
      throw new Error(check.errors[0]);
    }

    const basePath = `workspaces/${workspaceId}`;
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
      for (const prod of mapsRef.current.products.values()) {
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
      mapsRef.current.categories.set(categoryId, {
        ...existing,
        name: nextName,
        updatedAtMs: now,
      });
      for (const prod of updatedProductsLocal) {
        mapsRef.current.products.set(prod.id, prod);
      }
      emitCategories();
      if (updatedProductsLocal.length > 0) emitProducts();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `${basePath}/categories/${categoryId}`);
    }
  }

  /** Exclui uma categoria do banco após garantir que nenhum produto depende dela. */
  async function deleteCategory(categoryId: string): Promise<void> {
    assertCanEdit();
    const existing = mapsRef.current.categories.get(categoryId);
    if (!existing) return;

    const nameLower = existing.name.trim().toLowerCase();
    const usedCount = Array.from(mapsRef.current.products.values()).filter(
      (p) => p.category.trim().toLowerCase() === nameLower
    ).length;
    if (usedCount > 0) {
      throw new Error(
        `Há ${usedCount} produto(s) vinculado(s) à categoria "${existing.name}". Renomeie ou mova esses produtos antes de excluir.`
      );
    }

    const basePath = `workspaces/${workspaceId}`;
    try {
      await deleteDoc(doc(db, basePath, 'categories', categoryId));
      mapsRef.current.categories.delete(categoryId);
      emitCategories();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `${basePath}/categories/${categoryId}`);
    }
  }

  /** Cria uma nova forma de pagamento dinâmica na coleção `/paymentMethods`. */
  async function createPaymentMethod(input: WorkspacePaymentMethodInput): Promise<WorkspacePaymentMethod> {
    assertCanEdit();
    const check = validatePaymentMethodInput(input, Array.from(mapsRef.current.paymentMethods.values()));
    if (!check.valid) {
      throw new Error(check.errors[0]);
    }

    const basePath = `workspaces/${workspaceId}`;
    const ref = doc(collection(db, basePath, 'paymentMethods'));
    try {
      await setDoc(ref, {
        ownerId: uid,
        code: check.sanitized.code,
        label: check.sanitized.label,
        active: check.sanitized.active,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      const now = Date.now();
      const created: WorkspacePaymentMethod = {
        id: ref.id,
        ownerId: uid!,
        code: check.sanitized.code,
        label: check.sanitized.label,
        active: check.sanitized.active,
        createdAtMs: now,
        updatedAtMs: now,
      };
      mapsRef.current.paymentMethods.set(ref.id, created);
      emitPaymentMethods();
      return created;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `${basePath}/paymentMethods/${ref.id}`);
    }
  }

  /** Atualiza nome, status ou código de forma de pagamento no banco (preserva códigos já usados em pagamentos). */
  async function updatePaymentMethod(methodId: string, input: WorkspacePaymentMethodInput): Promise<void> {
    assertCanEdit();
    const existing = mapsRef.current.paymentMethods.get(methodId);
    if (!existing) throw new Error('Forma de pagamento não encontrada.');

    const check = validatePaymentMethodInput(
      input,
      Array.from(mapsRef.current.paymentMethods.values()),
      methodId
    );
    if (!check.valid) {
      throw new Error(check.errors[0]);
    }

    if (existing.code !== check.sanitized.code) {
      const hasHistoricalPayments = Array.from(mapsRef.current.payments.values()).some(
        (p) => p.method === existing.code
      );
      if (hasHistoricalPayments) {
        throw new Error(
          'O código desta forma de pagamento não pode ser alterado porque já existem pagamentos registrados com ele; edite apenas o nome de exibição.'
        );
      }
    }

    const basePath = `workspaces/${workspaceId}`;
    try {
      await updateDoc(doc(db, basePath, 'paymentMethods', methodId), {
        code: check.sanitized.code,
        label: check.sanitized.label,
        active: check.sanitized.active,
        updatedAt: serverTimestamp(),
      });
      mapsRef.current.paymentMethods.set(methodId, {
        ...existing,
        code: check.sanitized.code,
        label: check.sanitized.label,
        active: check.sanitized.active,
        updatedAtMs: Date.now(),
      });
      emitPaymentMethods();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `${basePath}/paymentMethods/${methodId}`);
    }
  }

  /** Exclui uma forma de pagamento dinâmica da coleção `/paymentMethods`. */
  async function deletePaymentMethod(methodId: string): Promise<void> {
    assertCanEdit();
    const existing = mapsRef.current.paymentMethods.get(methodId);
    if (!existing) return;

    const basePath = `workspaces/${workspaceId}`;
    try {
      await deleteDoc(doc(db, basePath, 'paymentMethods', methodId));
      mapsRef.current.paymentMethods.delete(methodId);
      emitPaymentMethods();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `${basePath}/paymentMethods/${methodId}`);
    }
  }

  /** Importa categorias, unidades básicas/em uso e formas de pagamento padrão para o banco de dados sob ação explícita do usuário. */
  async function initializeDefaultCatalogs(): Promise<{
    addedCategories: number;
    addedUnits: number;
    addedPaymentMethods: number;
  }> {
    assertCanEdit();
    const basePath = `workspaces/${workspaceId}`;
    const existingCatNames = new Set(
      Array.from(mapsRef.current.categories.values()).map((c) => c.name.trim().toLowerCase())
    );
    const existingUnitCodes = new Set(
      Array.from(mapsRef.current.customUnits.values()).map((u) => u.code.trim().toLowerCase())
    );
    const existingMethodCodes = new Set(
      Array.from(mapsRef.current.paymentMethods.values()).map((m) => m.code.trim().toLowerCase())
    );

    const candidateCategories = new Set<string>(DEFAULT_CATEGORY_NAMES);
    for (const prod of mapsRef.current.products.values()) {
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
    for (const prod of mapsRef.current.products.values()) collectUsedUnit(prod.unit);
    for (const ing of mapsRef.current.ingredients.values()) collectUsedUnit(ing.unit);
    for (const rec of mapsRef.current.recipeItems.values()) collectUsedUnit(rec.unit);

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
          ownerId: uid,
          name: cleanName,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
      });
      newCategoriesLocal.push({
        id: ref.id,
        ownerId: uid!,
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
          ownerId: uid,
          code: unitCandidate.code,
          label: unitCandidate.label,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
      });
      newUnitsLocal.push({
        id: ref.id,
        ownerId: uid!,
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
          ownerId: uid,
          code: defMethod.code,
          label: defMethod.label,
          active: defMethod.active,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
      });
      newMethodsLocal.push({
        id: ref.id,
        ownerId: uid!,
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
      for (const c of newCategoriesLocal) mapsRef.current.categories.set(c.id, c);
      for (const u of newUnitsLocal) mapsRef.current.customUnits.set(u.id, u);
      for (const m of newMethodsLocal) mapsRef.current.paymentMethods.set(m.id, m);
      if (newCategoriesLocal.length > 0) emitCategories();
      if (newUnitsLocal.length > 0) emitCustomUnits();
      if (newMethodsLocal.length > 0) emitPaymentMethods();
      return {
        addedCategories: newCategoriesLocal.length,
        addedUnits: newUnitsLocal.length,
        addedPaymentMethods: newMethodsLocal.length,
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `${basePath}/catalogs`);
    }
  }

  async function createProduct(input: ProductInput): Promise<string> {
    assertCanEdit();
    const dedupeKey = `prod:${input.name.trim().toLowerCase()}:${(input.sku || '').trim().toLowerCase()}:${input.unitPriceCents}:${input.costPriceCents ?? 'nocost'}`;
    const existing = inFlightProductCreationsRef.current.get(dedupeKey);
    if (existing) {
      return existing;
    }

    const run = async (): Promise<string> => {
      const check = validateProductInput({
        ...input,
        showInSales: typeof input.showInSales === 'boolean' ? input.showInSales : true,
      });
      if (!check.valid) throw new Error(check.errors[0]);

      const ref = doc(collection(db, 'workspaces', workspaceId!, 'products'));
      try {
        await setDoc(ref, {
          ownerId: uid,
          ...check.sanitized,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        const now = Date.now();
        mapsRef.current.products.set(ref.id, {
          id: ref.id,
          ownerId: uid!,
          ...check.sanitized,
          showInSales: check.sanitized.showInSales ?? true,
          createdAtMs: now,
          updatedAtMs: now,
        });
        emitProducts();
        return ref.id;
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `workspaces/${workspaceId}/products/${ref.id}`);
      }
    };

    const task = run();
    inFlightProductCreationsRef.current.set(dedupeKey, task);
    task.then(
      () => {
        setTimeout(() => {
          if (inFlightProductCreationsRef.current.get(dedupeKey) === task) {
            inFlightProductCreationsRef.current.delete(dedupeKey);
          }
        }, 3000);
      },
      () => {
        if (inFlightProductCreationsRef.current.get(dedupeKey) === task) {
          inFlightProductCreationsRef.current.delete(dedupeKey);
        }
      }
    );
    return task;
  }

  async function updateProduct(productId: string, input: ProductInput): Promise<void> {
    assertCanEdit();
    const existingProd = mapsRef.current.products.get(productId);
    const resolvedShowInSales =
      typeof input.showInSales === 'boolean' ? input.showInSales : (existingProd?.showInSales ?? true);
    const check = validateProductInput({
      ...input,
      showInSales: resolvedShowInSales,
    });
    if (!check.valid) throw new Error(check.errors[0]);

    const basePath = `workspaces/${workspaceId}`;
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

    const nextProductsMap = new Map(mapsRef.current.products);
    const updatedLocalProduct: Product = {
      id: productId,
      ownerId: existingProd?.ownerId ?? uid!,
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

    const kitCascade = collectAffectedKitUpdates(nextProductsMap, new Set([productId]), basePath, now);
    ops.push(...kitCascade.ops);

    try {
      await commitChunkedOps(ops);
      mapsRef.current.products.set(productId, updatedLocalProduct);
      for (const kp of kitCascade.updatedKitProducts) {
        mapsRef.current.products.set(kp.id, kp);
      }
      for (const ki of kitCascade.updatedKitItems) {
        mapsRef.current.kitItems.set(ki.id, ki);
      }
      emitProducts();
      if (kitCascade.updatedKitItems.length > 0) emitKitItems();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `workspaces/${workspaceId}/products/${productId}`);
    }
  }

  async function saveProductWithRecipe(opts: {
    productId?: string;
    product: ProductInput;
    recipeItems: RecipeItemInput[];
    recipeYield: number;
    recipeNotes?: string;
    recipeCompleted?: boolean;
  }): Promise<string> {
    assertCanEdit();
    const dedupeKey = !opts.productId
      ? `recipe:${opts.product.name.trim().toLowerCase()}:${(opts.product.sku || '').trim().toLowerCase()}:${opts.product.unitPriceCents}:${opts.recipeYield}:${opts.recipeItems.map((i) => `${i.ingredientId}_${i.quantity}_${i.unit}`).sort().join(';')}`
      : null;

    if (dedupeKey) {
      const existing = inFlightProductCreationsRef.current.get(dedupeKey);
      if (existing) {
        return existing;
      }
    }

    const run = async (): Promise<string> => {
      const existingLocalProduct = opts.productId ? mapsRef.current.products.get(opts.productId) : undefined;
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

    const ingredientsById = mapsRef.current.ingredients;
    const hasRecipe = opts.recipeItems.length > 0;
    const effectiveYield = hasRecipe ? opts.recipeYield : 1;

    if (hasRecipe) {
      const recipeCheck = validateRecipeLines(opts.recipeItems, ingredientsById, effectiveYield);
      if (!recipeCheck.valid) throw new Error(recipeCheck.errors[0]);
    }

    const computedSummary = hasRecipe
      ? computeRecipeCostSummary(opts.recipeItems, ingredientsById, effectiveYield)
      : null;

    if (computedSummary && (computedSummary.hasIncompatibleUnits || computedSummary.missingIngredientsCount > 0)) {
      throw new Error('Corrija as unidades incompatíveis ou ingredientes ausentes na receita antes de salvar.');
    }

    const basePath = `workspaces/${workspaceId}`;
    const isEditing = Boolean(opts.productId);
    const productRef = isEditing
      ? doc(db, basePath, 'products', opts.productId!)
      : doc(collection(db, basePath, 'products'));
    const targetProductId = productRef.id;

    const existingRecipeItems = Array.from(mapsRef.current.recipeItems.values()).filter(
      (item) => item.productId === targetProductId
    );
    const existingKitItems = Array.from(mapsRef.current.kitItems.values()).filter(
      (item) => item.kitProductId === targetProductId
    );

    const resolvedCostPriceCents = hasRecipe
      ? computedSummary!.unitCostCents
      : productCheck.sanitized.costPriceCents;
    const resolvedRecipeYield = hasRecipe ? computedSummary!.recipeYield : undefined;
    const resolvedRecipeNotes = productCheck.sanitized.recipeNotes;
    const resolvedRecipeCompleted = hasRecipe
      ? Boolean(productCheck.sanitized.recipeCompleted)
      : undefined;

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
        ownerId: uid,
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
          ownerId: uid,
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
        ownerId: uid!,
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
      ownerId: existingLocalProduct?.ownerId ?? uid!,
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
    const nextKitItemsSnapshot = Array.from(mapsRef.current.kitItems.values()).filter(
      (k) => !removedKitItemIdSet.has(k.id)
    );

    let kitCascade: ReturnType<typeof collectAffectedKitUpdates> = {
      ops: [],
      updatedKitProducts: [],
      updatedKitItems: [],
    };
    if (isEditing) {
      const nextProductsMap = new Map(mapsRef.current.products);
      nextProductsMap.set(targetProductId, nextLocalProduct);
      kitCascade = collectAffectedKitUpdates(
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
      mapsRef.current.products.set(targetProductId, nextLocalProduct);
      for (const kp of kitCascade.updatedKitProducts) {
        mapsRef.current.products.set(kp.id, kp);
      }
      for (const ki of kitCascade.updatedKitItems) {
        mapsRef.current.kitItems.set(ki.id, ki);
      }
      pruneCollectionItems(mapsRef.current.recipeItems, removedRecipeIds);
      upsertCollectionItems(mapsRef.current.recipeItems, createdLocalRecipeItems);
      if (removedKitItemIds.length > 0) {
        pruneCollectionItems(mapsRef.current.kitItems, removedKitItemIds);
      }
      emitProducts();
      emitRecipeItems();
      if (removedKitItemIds.length > 0 || kitCascade.updatedKitItems.length > 0) emitKitItems();
      return targetProductId;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `${basePath}/products/${targetProductId}`);
    }
  };

  if (!dedupeKey) {
    return run();
  }

  const task = run();
  inFlightProductCreationsRef.current.set(dedupeKey, task);
  task.then(
    () => {
      setTimeout(() => {
        if (inFlightProductCreationsRef.current.get(dedupeKey) === task) {
          inFlightProductCreationsRef.current.delete(dedupeKey);
        }
      }, 3000);
    },
    () => {
      if (inFlightProductCreationsRef.current.get(dedupeKey) === task) {
        inFlightProductCreationsRef.current.delete(dedupeKey);
      }
    }
  );
  return task;
}

  async function saveProductWithKit(opts: {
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
  }): Promise<string> {
    assertCanEdit();
    const dedupeKey = !opts.productId
      ? `kit:${opts.name.trim().toLowerCase()}:${(opts.sku || '').trim().toLowerCase()}:${opts.pricingMode}:${opts.unitPriceCents}:${opts.items.map((i) => `${i.componentProductId}_${i.quantity}`).sort().join(';')}:${(opts.ingredientItems || []).map((i) => `${i.ingredientId}_${i.quantity}_${i.unit}`).sort().join(';')}`
      : null;

    if (dedupeKey) {
      const existing = inFlightProductCreationsRef.current.get(dedupeKey);
      if (existing) {
        return existing;
      }
    }

    const run = async (): Promise<string> => {
      const allCurrentKitItems = Array.from(mapsRef.current.kitItems.values());
    const linesCheck = validateKitLines(
      opts.items,
      mapsRef.current.products,
      opts.productId,
      allCurrentKitItems
    );
    if (!linesCheck.valid) {
      throw new Error(linesCheck.errors[0]);
    }

    const extraIngredientLines = opts.ingredientItems ?? [];
    if (extraIngredientLines.length > 0) {
      const ingCheck = validateRecipeLines(extraIngredientLines, mapsRef.current.ingredients, 1);
      if (!ingCheck.valid) {
        throw new Error(ingCheck.errors[0]);
      }
    }

    const summary = computeKitPricingSummary(
      opts.items,
      mapsRef.current.products,
      opts.pricingMode,
      extraIngredientLines,
      mapsRef.current.ingredients
    );
    if (summary.hasIncompatibleIngredientUnits) {
      throw new Error('Há ingredientes extras com unidade incompatível no kit.');
    }
    if (summary.missingIngredientsCount > 0) {
      throw new Error('Um ou mais ingredientes selecionados no kit não foram encontrados.');
    }

    const existingLocalProduct = opts.productId ? mapsRef.current.products.get(opts.productId) : undefined;
    const resolvedShowInSales =
      typeof opts.showInSales === 'boolean'
        ? opts.showInSales
        : (existingLocalProduct?.showInSales ?? true);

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
    if (!productCheck.valid) {
      throw new Error(productCheck.errors[0]);
    }

    const basePath = `workspaces/${workspaceId}`;
    const isEditing = Boolean(opts.productId);
    const productRef = isEditing
      ? doc(db, basePath, 'products', opts.productId!)
      : doc(collection(db, basePath, 'products'));
    const targetProductId = productRef.id;

    const existingKitItems = allCurrentKitItems.filter((k) => k.kitProductId === targetProductId);
    const allCurrentRecipeItems = Array.from(mapsRef.current.recipeItems.values());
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
        ownerId: uid,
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
      const ing = mapsRef.current.ingredients.get(ingLine.ingredientId)!;
      const lineRef = doc(collection(db, basePath, 'recipeItems'));
      const cleanQty = Math.round(ingLine.quantity * 10000) / 10000;
      const ingName = ing.name.slice(0, BLUEPRINT_LIMITS.INGREDIENT_NAME_MAX);
      ops.push({
        kind: 'set',
        ref: lineRef,
        data: {
          ownerId: uid,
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
        ownerId: uid!,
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
      const comp = mapsRef.current.products.get(line.componentProductId)!;
      const lineRef = doc(collection(db, basePath, 'kitItems'));
      const cleanQty = Math.round(line.quantity * 10000) / 10000;
      const compNameSnap = comp.name.slice(0, BLUEPRINT_LIMITS.PRODUCT_NAME_MAX);
      const compUnitSnap = comp.unit.slice(0, BLUEPRINT_LIMITS.PRODUCT_UNIT_MAX);

      ops.push({
        kind: 'set',
        ref: lineRef,
        data: {
          ownerId: uid,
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
        ownerId: uid!,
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
      ownerId: existingLocalProduct?.ownerId ?? uid!,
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
      const nextProductsMap = new Map(mapsRef.current.products);
      nextProductsMap.set(targetProductId, nextLocalProduct);
      kitCascade = collectAffectedKitUpdates(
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
      mapsRef.current.products.set(targetProductId, nextLocalProduct);
      for (const kp of kitCascade.updatedKitProducts) {
        mapsRef.current.products.set(kp.id, kp);
      }
      for (const ki of kitCascade.updatedKitItems) {
        mapsRef.current.kitItems.set(ki.id, ki);
      }
      if (removedRecipeIds.length > 0 || createdLocalRecipeItems.length > 0) {
        pruneCollectionItems(mapsRef.current.recipeItems, removedRecipeIds);
        upsertCollectionItems(mapsRef.current.recipeItems, createdLocalRecipeItems);
        emitRecipeItems();
      }
      pruneCollectionItems(mapsRef.current.kitItems, removedKitItemIds);
      upsertCollectionItems(mapsRef.current.kitItems, createdLocalKitItems);
      emitProducts();
      emitKitItems();
      return targetProductId;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `${basePath}/products/${targetProductId}`);
    }
  };

  if (!dedupeKey) {
    return run();
  }

  const task = run();
  inFlightProductCreationsRef.current.set(dedupeKey, task);
  task.then(
    () => {
      setTimeout(() => {
        if (inFlightProductCreationsRef.current.get(dedupeKey) === task) {
          inFlightProductCreationsRef.current.delete(dedupeKey);
        }
      }, 3000);
    },
    () => {
      if (inFlightProductCreationsRef.current.get(dedupeKey) === task) {
        inFlightProductCreationsRef.current.delete(dedupeKey);
      }
    }
  );
  return task;
}

  async function toggleProductActive(product: Product): Promise<void> {
    assertCanEdit();
    try {
      await updateDoc(doc(db, 'workspaces', workspaceId!, 'products', product.id), {
        active: !product.active,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `workspaces/${workspaceId}/products/${product.id}`);
    }
  }

  async function toggleProductShowInSales(product: Product): Promise<void> {
    assertCanEdit();
    const nextShowInSales = product.showInSales === false;
    try {
      await updateDoc(doc(db, 'workspaces', workspaceId!, 'products', product.id), {
        showInSales: nextShowInSales,
        updatedAt: serverTimestamp(),
      });
      const existingProd = mapsRef.current.products.get(product.id);
      if (existingProd) {
        mapsRef.current.products.set(product.id, {
          ...existingProd,
          showInSales: nextShowInSales,
          updatedAtMs: Date.now(),
        });
        emitProducts();
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `workspaces/${workspaceId}/products/${product.id}`);
    }
  }

  async function deleteProduct(productId: string): Promise<void> {
    assertCanEdit();
    const usedInKits = Array.from(mapsRef.current.kitItems.values()).some(
      (k) => k.componentProductId === productId && k.kitProductId !== productId
    );
    if (usedInKits) {
      throw new Error('Este produto faz parte de um ou mais kits. Remova-o dos kits antes de excluir.');
    }

    const basePath = `workspaces/${workspaceId}`;
    const productRecipeItems = Array.from(mapsRef.current.recipeItems.values()).filter(
      (r) => r.productId === productId
    );
    const productKitItems = Array.from(mapsRef.current.kitItems.values()).filter(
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
      mapsRef.current.products.delete(productId);
      pruneCollectionItems(mapsRef.current.recipeItems, removedRecipeIds);
      pruneCollectionItems(mapsRef.current.kitItems, removedKitItemIds);
      emitProducts();
      emitRecipeItems();
      if (removedKitItemIds.length > 0) emitKitItems();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `${basePath}/products/${productId}`);
    }
  }

  async function createIngredient(input: IngredientInput): Promise<string> {
    assertCanEdit();
    const check = validateIngredientInput(input);
    if (!check.valid) throw new Error(check.errors[0]);

    const basePath = `workspaces/${workspaceId}`;
    const ingRef = doc(collection(db, basePath, 'ingredients'));
    const historyRef = doc(collection(db, basePath, 'ingredientPriceHistory'));
    const { recordedDate, ...ingFields } = check.sanitized;

    const batch = writeBatch(db);
    batch.set(ingRef, {
      ownerId: uid,
      ...ingFields,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(historyRef, {
      ownerId: uid,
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
      mapsRef.current.ingredients.set(ingRef.id, {
        id: ingRef.id,
        ownerId: uid!,
        ...ingFields,
        createdAtMs: now,
        updatedAtMs: now,
      });
      mapsRef.current.ingredientPriceHistory.set(historyRef.id, {
        id: historyRef.id,
        ownerId: uid!,
        ingredientId: ingRef.id,
        ingredientNameSnapshot: ingFields.name,
        unit: ingFields.unit,
        packageQuantity: ingFields.packageQuantity,
        packagePriceCents: ingFields.packagePriceCents,
        recordedDate,
        notes: ingFields.notes || 'Cadastro inicial',
        createdAtMs: now,
      });
      emitIngredients();
      emitIngredientPriceHistory();
      return ingRef.id;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `${basePath}/ingredients/${ingRef.id}`);
    }
  }

  async function createIngredientsBatch(inputs: IngredientInput[]): Promise<string[]> {
    assertCanEdit();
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

    const basePath = `workspaces/${workspaceId}`;
    const now = Date.now();
    const createdIds: string[] = [];
    const localIngredients: Ingredient[] = [];
    const localHistories: IngredientPriceHistoryEntry[] = [];

    const ops: Array<{ ref: ReturnType<typeof doc>; data: Record<string, unknown> }> = [];
    for (const sanitized of sanitizedList) {
      const ingRef = doc(collection(db, basePath, 'ingredients'));
      const historyRef = doc(collection(db, basePath, 'ingredientPriceHistory'));
      const { recordedDate, ...ingFields } = sanitized;

      ops.push({
        ref: ingRef,
        data: {
          ownerId: uid,
          ...ingFields,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
      });
      ops.push({
        ref: historyRef,
        data: {
          ownerId: uid,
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
        ownerId: uid!,
        ...ingFields,
        createdAtMs: now,
        updatedAtMs: now,
      });
      localHistories.push({
        id: historyRef.id,
        ownerId: uid!,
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
      for (let i = 0; i < ops.length; i += 400) {
        const chunk = ops.slice(i, i + 400);
        const batch = writeBatch(db);
        for (const op of chunk) {
          batch.set(op.ref, op.data);
        }
        await batch.commit();
      }

      for (const ing of localIngredients) {
        mapsRef.current.ingredients.set(ing.id, ing);
      }
      for (const hist of localHistories) {
        mapsRef.current.ingredientPriceHistory.set(hist.id, hist);
      }
      emitIngredients();
      emitIngredientPriceHistory();
      return createdIds;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `${basePath}/ingredients`);
    }
  }

  async function updateIngredient(
    ingredientId: string,
    input: IngredientInput,
    options?: { forceLogHistory?: boolean }
  ): Promise<void> {
    assertCanEdit();
    const check = validateIngredientInput(input);
    if (!check.valid) throw new Error(check.errors[0]);

    const existingIng =
      mapsRef.current.ingredients.get(ingredientId) ?? ingredients.find((i) => i.id === ingredientId);
    if (!existingIng) throw new Error('Ingrediente não encontrado.');

    const basePath = `workspaces/${workspaceId}`;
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
    const nextIngredientsMap = new Map(mapsRef.current.ingredients);
    nextIngredientsMap.set(ingredientId, updatedIngredient);

    // Find affected recipeItems and products
    const allRecipeItems = Array.from(mapsRef.current.recipeItems.values());
    const affectedRecipeItems = allRecipeItems.filter((r) => r.ingredientId === ingredientId);
    const affectedProductIds = Array.from(new Set(affectedRecipeItems.map((r) => r.productId)));

    type WriteOp =
      | { kind: 'update'; ref: ReturnType<typeof doc>; data: Record<string, unknown> }
      | { kind: 'set'; ref: ReturnType<typeof doc>; data: Record<string, unknown> };

    const ops: WriteOp[] = [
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
      const noteText = ingFields.notes || (priceOrMeasureChanged ? 'Atualização de preço' : 'Registro de preço');
      ops.push({
        kind: 'set',
        ref: historyRef,
        data: {
          ownerId: uid,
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
        ownerId: uid!,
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
    const nextProductsMap = new Map(mapsRef.current.products);
    const now = Date.now();
    for (const prodId of affectedProductIds) {
      const prod = mapsRef.current.products.get(prodId);
      if (!prod) continue;
      if (prod.isKit) {
        directAffectedKitIds.add(prodId);
        continue;
      }
      const prodLines = allRecipeItems.filter((r) => r.productId === prodId);
      const summary = computeRecipeCostSummary(prodLines, nextIngredientsMap, prod.recipeYield ?? 1);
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
      for (let i = 0; i < ops.length; i += 400) {
        const chunk = ops.slice(i, i + 400);
        const batch = writeBatch(db);
        for (const op of chunk) {
          if (op.kind === 'update') {
            batch.update(op.ref, op.data);
          } else {
            batch.set(op.ref, op.data);
          }
        }
        await batch.commit();
      }

      mapsRef.current.ingredients.set(ingredientId, updatedIngredient);
      if (createdHistoryEntry) {
        mapsRef.current.ingredientPriceHistory.set(createdHistoryEntry.id, createdHistoryEntry);
      }
      if (existingIng.name !== ingFields.name) {
        for (const r of affectedRecipeItems) {
          mapsRef.current.recipeItems.set(r.id, {
            ...r,
            ingredientNameSnapshot: ingFields.name,
            updatedAtMs: now,
          });
        }
        emitRecipeItems();
      }
      for (const p of updatedProductsLocal) {
        mapsRef.current.products.set(p.id, p);
      }
      for (const kp of kitCascade.updatedKitProducts) {
        mapsRef.current.products.set(kp.id, kp);
      }
      for (const ki of kitCascade.updatedKitItems) {
        mapsRef.current.kitItems.set(ki.id, ki);
      }
      emitIngredients();
      if (createdHistoryEntry) emitIngredientPriceHistory();
      if (updatedProductsLocal.length > 0 || kitCascade.updatedKitProducts.length > 0) emitProducts();
      if (kitCascade.updatedKitItems.length > 0) emitKitItems();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `${basePath}/ingredients/${ingredientId}`);
    }
  }

  async function deleteIngredient(ingredientId: string): Promise<void> {
    assertCanEdit();
    const usedInRecipes = Array.from(mapsRef.current.recipeItems.values()).some(
      (r) => r.ingredientId === ingredientId
    );
    if (usedInRecipes) {
      throw new Error(
        'Este ingrediente faz parte da receita de um ou mais produtos ou kits. Remova-o antes de excluir.'
      );
    }

    const basePath = `workspaces/${workspaceId}`;
    const historyEntries = Array.from(mapsRef.current.ingredientPriceHistory.values()).filter(
      (h) => h.ingredientId === ingredientId
    );
    const refsToDelete = [
      doc(db, basePath, 'ingredients', ingredientId),
      ...historyEntries.map((h) => doc(db, basePath, 'ingredientPriceHistory', h.id)),
    ];

    try {
      for (let i = 0; i < refsToDelete.length; i += 400) {
        const chunk = refsToDelete.slice(i, i + 400);
        const batch = writeBatch(db);
        for (const ref of chunk) {
          batch.delete(ref);
        }
        await batch.commit();
      }

      mapsRef.current.ingredients.delete(ingredientId);
      pruneCollectionItems(
        mapsRef.current.ingredientPriceHistory,
        historyEntries.map((h) => h.id)
      );
      emitIngredients();
      emitIngredientPriceHistory();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `${basePath}/ingredients/${ingredientId}`);
    }
  }

  async function registerIngredientsPurchase(input: IngredientPurchaseInput): Promise<{
    updatedIngredientsCount: number;
    affectedProductsCount: number;
    totalSpentCents: number;
  }> {
    assertCanEdit();
    const allRecipeItems = Array.from(mapsRef.current.recipeItems.values());
    const validation = validateBulkIngredientPurchase(input, mapsRef.current.ingredients, allRecipeItems);
    if (!validation.valid) {
      throw new Error(validation.errors[0]);
    }

    const basePath = `workspaces/${workspaceId}`;
    const now = Date.now();
    const nextIngredientsMap = new Map(mapsRef.current.ingredients);
    const touchedIngredientIds = new Set<string>();

    type BatchWriteOp =
      | { kind: 'update'; ref: ReturnType<typeof doc>; data: Record<string, unknown> }
      | { kind: 'set'; ref: ReturnType<typeof doc>; data: Record<string, unknown> };

    const ops: BatchWriteOp[] = [];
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
          ownerId: uid,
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
        ownerId: uid!,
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
    const nextProductsMap = new Map(mapsRef.current.products);
    for (const prodId of affectedProductIds) {
      const prod = mapsRef.current.products.get(prodId);
      if (!prod) continue;
      if (prod.isKit) {
        directAffectedKitIds.add(prodId);
        continue;
      }
      const prodLines = allRecipeItems.filter((r) => r.productId === prodId);
      const summary = computeRecipeCostSummary(prodLines, nextIngredientsMap, prod.recipeYield ?? 1);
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
      for (let i = 0; i < ops.length; i += 400) {
        const chunk = ops.slice(i, i + 400);
        const batch = writeBatch(db);
        for (const op of chunk) {
          if (op.kind === 'update') {
            batch.update(op.ref, op.data);
          } else {
            batch.set(op.ref, op.data);
          }
        }
        await batch.commit();
      }

      for (const ing of updatedIngredientsLocal) {
        mapsRef.current.ingredients.set(ing.id, ing);
      }
      for (const entry of createdHistoryLocal) {
        mapsRef.current.ingredientPriceHistory.set(entry.id, entry);
      }
      for (const prod of updatedProductsLocal) {
        mapsRef.current.products.set(prod.id, prod);
      }
      for (const kp of kitCascade.updatedKitProducts) {
        mapsRef.current.products.set(kp.id, kp);
      }
      for (const ki of kitCascade.updatedKitItems) {
        mapsRef.current.kitItems.set(ki.id, ki);
      }

      emitIngredients();
      emitIngredientPriceHistory();
      if (updatedProductsLocal.length > 0 || kitCascade.updatedKitProducts.length > 0) {
        emitProducts();
      }
      if (kitCascade.updatedKitItems.length > 0) {
        emitKitItems();
      }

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

  async function createCustomer(input: CustomerInput): Promise<string> {
    assertCanEdit();
    const check = validateCustomerInput(input);
    if (!check.valid) throw new Error(check.errors[0]);

    const ref = doc(collection(db, 'workspaces', workspaceId!, 'customers'));
    try {
      await setDoc(ref, {
        ownerId: uid,
        ...check.sanitized,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      const now = Date.now();
      mapsRef.current.customers.set(ref.id, {
        id: ref.id,
        ownerId: uid!,
        ...check.sanitized,
        createdAtMs: now,
        updatedAtMs: now,
      });
      emitCustomers();
      return ref.id;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `workspaces/${workspaceId}/customers/${ref.id}`);
    }
  }

  async function updateCustomer(customerId: string, input: CustomerInput): Promise<void> {
    assertCanEdit();
    const check = validateCustomerInput(input);
    if (!check.valid) throw new Error(check.errors[0]);

    try {
      await updateDoc(doc(db, 'workspaces', workspaceId!, 'customers', customerId), {
        ...check.sanitized,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `workspaces/${workspaceId}/customers/${customerId}`);
    }
  }

  async function deleteCustomer(customerId: string): Promise<void> {
    assertCanEdit();
    try {
      await deleteDoc(doc(db, 'workspaces', workspaceId!, 'customers', customerId));
      mapsRef.current.customers.delete(customerId);
      emitCustomers();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `workspaces/${workspaceId}/customers/${customerId}`);
    }
  }

  function resolveSaleItemsCost(items: SaleInput['items']): {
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
      const product =
        mapsRef.current.products.get(item.productId) ?? products.find((p) => p.id === item.productId);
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

  async function createCreditSale(input: SaleInput): Promise<string> {
    assertCanEdit();
    const configuredMethods = Array.from(mapsRef.current.paymentMethods.values());
    const check = validateSaleInput(input, configuredMethods.length > 0 ? configuredMethods : undefined);
    if (!check.valid) throw new Error(check.errors[0]);

    const customer = await resolveCustomerForSale(input.customerId);
    if (!customer) throw new Error('Cliente selecionado não encontrado.');

    const batch = writeBatch(db);
    const saleRef = doc(collection(db, 'workspaces', workspaceId!, 'sales'));
    const sanitizedNotes = input.notes.trim().slice(0, BLUEPRINT_LIMITS.SALE_NOTES_MAX);
    const costInfo = resolveSaleItemsCost(input.items);

    const saleData: Record<string, unknown> = {
      ownerId: uid,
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
      const itemRef = doc(collection(db, 'workspaces', workspaceId!, 'saleItems'));
      const subtotalCents = calculateLineSubtotalCents(item.quantity, item.unitPriceCents);
      const lineCost = costInfo.itemPayloads[index];
      const itemData: Record<string, unknown> = {
        ownerId: uid,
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
      const paymentRef = doc(collection(db, 'workspaces', workspaceId!, 'payments'));
      batch.set(paymentRef, {
        ownerId: uid,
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
      handleFirestoreError(error, OperationType.WRITE, `workspaces/${workspaceId}/sales/${saleRef.id}`);
    }
  }

  async function updateCreditSale(saleId: string, input: SaleInput): Promise<void> {
    assertCanEdit();
    const configuredMethods = Array.from(mapsRef.current.paymentMethods.values());
    const check = validateSaleInput(input, configuredMethods.length > 0 ? configuredMethods : undefined);
    if (!check.valid) throw new Error(check.errors[0]);

    const existingSale = mapsRef.current.sales.get(saleId) ?? sales.find((s) => s.id === saleId);
    if (!existingSale) throw new Error('Venda não encontrada.');
    if (existingSale.status === 'cancelled') {
      throw new Error('Vendas canceladas não podem ser editadas.');
    }

    const customer = await resolveCustomerForSale(input.customerId);
    if (!customer) throw new Error('Cliente selecionado não encontrado.');

    const batch = writeBatch(db);
    const saleRef = doc(db, 'workspaces', workspaceId!, 'sales', saleId);
    const sanitizedNotes = input.notes.trim().slice(0, BLUEPRINT_LIMITS.SALE_NOTES_MAX);
    const costInfo = resolveSaleItemsCost(input.items);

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
    for (const oldItem of Array.from(mapsRef.current.saleItems.values()).filter((i) => i.saleId === saleId)) {
      removedItemIds.push(oldItem.id);
      batch.delete(doc(db, 'workspaces', workspaceId!, 'saleItems', oldItem.id));
    }

    input.items.forEach((item, index) => {
      const itemRef = doc(collection(db, 'workspaces', workspaceId!, 'saleItems'));
      const subtotalCents = calculateLineSubtotalCents(item.quantity, item.unitPriceCents);
      const lineCost = costInfo.itemPayloads[index];
      const itemData: Record<string, unknown> = {
        ownerId: uid,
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
      pruneCollectionItems(mapsRef.current.saleItems, removedItemIds);
      emitSaleItems();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `workspaces/${workspaceId}/sales/${saleId}`);
    }
  }

  async function cancelSale(saleId: string): Promise<void> {
    assertCanEdit();
    try {
      await updateDoc(doc(db, 'workspaces', workspaceId!, 'sales', saleId), {
        status: 'cancelled',
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `workspaces/${workspaceId}/sales/${saleId}`);
    }
  }

  async function deleteSaleWithItems(saleId: string): Promise<void> {
    assertCanEdit();
    const batch = writeBatch(db);
    batch.delete(doc(db, 'workspaces', workspaceId!, 'sales', saleId));
    const removedItemIds: string[] = [];
    for (const item of Array.from(mapsRef.current.saleItems.values()).filter((i) => i.saleId === saleId)) {
      removedItemIds.push(item.id);
      batch.delete(doc(db, 'workspaces', workspaceId!, 'saleItems', item.id));
    }
    try {
      await batch.commit();
      mapsRef.current.sales.delete(saleId);
      pruneCollectionItems(mapsRef.current.saleItems, removedItemIds);
      emitSales();
      emitSaleItems();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `workspaces/${workspaceId}/sales/${saleId}`);
    }
  }

  async function createPayment(input: PaymentInput): Promise<void> {
    assertCanEdit();
    const configuredMethods = Array.from(mapsRef.current.paymentMethods.values());
    const check = validatePaymentInput(input, configuredMethods.length > 0 ? configuredMethods : undefined);
    if (!check.valid) throw new Error(check.errors[0]);

    const ref = doc(collection(db, 'workspaces', workspaceId!, 'payments'));
    try {
      await setDoc(ref, {
        ownerId: uid,
        ...check.sanitized,
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `workspaces/${workspaceId}/payments/${ref.id}`);
    }
  }

  async function deletePayment(paymentId: string): Promise<void> {
    assertCanEdit();
    try {
      await deleteDoc(doc(db, 'workspaces', workspaceId!, 'payments', paymentId));
      mapsRef.current.payments.delete(paymentId);
      emitPayments();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `workspaces/${workspaceId}/payments/${paymentId}`);
    }
  }

  async function seedSampleData(): Promise<void> {
    assertCanEdit();
    if (products.length > 0 || customers.length > 0) return;

    const batch = writeBatch(db);
    const today = getTodayISODate();
    const past15 = addDaysISO(today, -15);
    const past5 = addDaysISO(today, -5);
    const duePast = addDaysISO(today, -2);
    const dueFuture = addDaysISO(today, 15);
    const basePath = `workspaces/${workspaceId}`;

    const p1 = doc(collection(db, basePath, 'products'));
    const p2 = doc(collection(db, basePath, 'products'));
    const p3 = doc(collection(db, basePath, 'products'));

    batch.set(p1, {
      ownerId: uid,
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
      ownerId: uid,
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
      ownerId: uid,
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
      ownerId: uid,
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
      ownerId: uid,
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
      ownerId: uid,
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
      ownerId: uid,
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
      ownerId: uid,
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
      ownerId: uid,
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
      ownerId: uid,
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
      ownerId: uid,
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

  if (listenerError) {
    throw listenerError;
  }

  return {
    loading,
    syncingHistory,
    hasLargeHistory,
    refreshFullHistory,
    canEdit,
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
    customerBalances,
    createCategory,
    updateCategory,
    deleteCategory,
    createCustomUnit,
    updateCustomUnit,
    deleteCustomUnit,
    createPaymentMethod,
    updatePaymentMethod,
    deletePaymentMethod,
    initializeDefaultCatalogs,
    createProduct,
    updateProduct,
    saveProductWithRecipe,
    saveProductWithKit,
    toggleProductActive,
    toggleProductShowInSales,
    deleteProduct,
    createIngredient,
    createIngredientsBatch,
    updateIngredient,
    deleteIngredient,
    registerIngredientsPurchase,
    createCustomer,
    updateCustomer,
    deleteCustomer,
    createCreditSale,
    updateCreditSale,
    cancelSale,
    deleteSaleWithItems,
    createPayment,
    deletePayment,
    seedSampleData,
  };
}
