import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import { useAuth } from '@/src/context/AuthContext';
import {
  sortCategories,
  sortCustomers,
  sortCustomUnits,
  sortIngredientPriceHistory,
  sortIngredients,
  sortKitItems,
  sortPaymentMethods,
  sortPayments,
  sortProducts,
  sortRecipeItems,
  sortSaleItems,
  sortSales,
  type LedgerCollectionKey,
} from '@/src/services/firestoreMappers';
import {
  cancelSaleRecord,
  createCategoryRecord,
  createCreditSaleRecord,
  createCustomerRecord,
  createCustomUnitRecord,
  createEmptyLedgerMaps,
  createIngredientRecord,
  createIngredientsBatchRecords,
  createPaymentMethodRecord,
  createPaymentRecord,
  createProductRecord,
  deleteCategoryRecord,
  deleteCustomerRecord,
  deleteCustomUnitRecord,
  deleteIngredientRecord,
  deletePaymentMethodRecord,
  deletePaymentRecord,
  deleteProductRecord,
  deleteSaleWithItemsRecord,
  fetchAllLedgerMaps,
  fetchIngredientPriceHistoryEntries,
  importWorkspaceBackupRecords,
  initializeDefaultCatalogsRecords,
  loadOlderPagedHistory,
  recordCustomerContactRecord,
  clearCustomerContactRecord,
  registerIngredientsPurchaseRecord,
  saveProductWithKitRecord,
  saveProductWithRecipeRecord,
  seedSampleDataRecords,
  subscribeProductionCatalogCollections,
  subscribeWorkspaceCollections,
  syncWorkspaceKitCosts,
  toggleProductActiveRecord,
  toggleProductShowInSalesRecord,
  updateCategoryRecord,
  updateCreditSaleRecord,
  updateCustomerRecord,
  updateCustomUnitRecord,
  updateIngredientRecord,
  updatePaymentMethodRecord,
  updateProductRecord,
  type LedgerEmitters,
  type LedgerMaps,
  type LedgerSessionCtx,
} from '@/src/services/ledgerService';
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
import { FIRESTORE_PAGE_SIZE, upsertCollectionItems } from '@/src/utils/collectionSync';
import type { ParsedWorkspaceBackup } from '@/src/utils/databaseRestore';
import type { IngredientPurchaseInput } from '@/src/utils/ingredientAnalytics';
import { canEditWorkspaceData, computeCustomerBalances, getTodayISODate } from '@/src/utils/ledger';

export interface UseLedgerDataOptions {
  /** Define se `ingredients`, `recipeItems` e `kitItems` devem ser assinados imediatamente (padrão: `true`). */
  includeProductionCatalogs?: boolean;
}

/**
 * Hook central de dados financeiros e operacionais da empresa ativa.
 * Gerencia estado React, assinaturas via `ledgerService` e cálculos derivados.
 */
export function useLedgerData(
  workspaceId: string | null,
  activeRole: WorkspaceRole,
  options?: UseLedgerDataOptions
) {
  const { authReady, user } = useAuth();
  const uid = user?.uid ?? null;
  const canEdit = canEditWorkspaceData(activeRole);
  const includeProductionCatalogs = options?.includeProductionCatalogs ?? true;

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

  const [loadedFlags, setLoadedFlags] = useState<Record<LedgerCollectionKey, boolean>>({
    products: false,
    categories: false,
    customUnits: false,
    paymentMethods: false,
    ingredients: false,
    ingredientPriceHistory: true,
    recipeItems: false,
    kitItems: false,
    customers: false,
    sales: false,
    saleItems: false,
    payments: false,
  });

  const [loadingPriceHistory, setLoadingPriceHistory] = useState(false);
  const [loadingOlderHistory, setLoadingOlderHistory] = useState(false);
  const [hasTruncatedHistory, setHasTruncatedHistory] = useState(false);
  const collectionCursorsRef = useRef<Map<string, QueryDocumentSnapshot<DocumentData>>>(new Map());
  const loadedIngredientHistoryIdsRef = useRef<Set<string>>(new Set());

  const epochRef = useRef(0);
  const autoSyncedEpochRef = useRef<number>(-1);
  const productionCatalogsSubscribedEpochRef = useRef<number>(-1);
  const includeProductionCatalogsRef = useRef<boolean>(includeProductionCatalogs);
  includeProductionCatalogsRef.current = includeProductionCatalogs;
  const inFlightProductCreationsRef = useRef<Map<string, Promise<string>>>(new Map());
  const mapsRef = useRef<LedgerMaps>(createEmptyLedgerMaps());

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

  const emitters = useMemo<LedgerEmitters>(
    () => ({
      products: emitProducts,
      categories: emitCategories,
      customUnits: emitCustomUnits,
      paymentMethods: emitPaymentMethods,
      ingredients: emitIngredients,
      ingredientPriceHistory: emitIngredientPriceHistory,
      recipeItems: emitRecipeItems,
      kitItems: emitKitItems,
      customers: emitCustomers,
      sales: emitSales,
      saleItems: emitSaleItems,
      payments: emitPayments,
    }),
    [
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
    ]
  );

  useEffect(() => {
    epochRef.current += 1;
    const currentEpoch = epochRef.current;

    mapsRef.current = createEmptyLedgerMaps();
    setTailSyncCount(0);
    setListenerError(null);
    collectionCursorsRef.current.clear();
    setHasTruncatedHistory(false);
    loadedIngredientHistoryIdsRef.current.clear();

    setLoadedFlags({
      products: false,
      categories: false,
      customUnits: false,
      paymentMethods: false,
      ingredients: false,
      ingredientPriceHistory: true,
      recipeItems: false,
      kitItems: false,
      customers: false,
      sales: false,
      saleItems: false,
      payments: false,
    });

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
      return;
    }

    const initialIncludeProduction = includeProductionCatalogsRef.current;
    productionCatalogsSubscribedEpochRef.current = initialIncludeProduction ? currentEpoch : -1;

    return subscribeWorkspaceCollections({
      workspaceId,
      maps: mapsRef.current,
      emitters,
      cursorsMap: collectionCursorsRef.current,
      includeProductionCatalogs: initialIncludeProduction,
      isStale: () => currentEpoch !== epochRef.current,
      onCollectionLoaded: (key) => {
        setLoadedFlags((prev) => ({ ...prev, [key]: true }));
      },
      onTailSyncDelta: (delta) => {
        setTailSyncCount((c) => Math.max(0, c + delta));
      },
      onTruncatedHistory: (truncated) => {
        setHasTruncatedHistory(truncated);
      },
      onError: (err) => {
        setListenerError(err);
      },
    });
  }, [authReady, uid, workspaceId, emitters]);

  useEffect(() => {
    if (!authReady || !uid || !workspaceId) return;
    if (!includeProductionCatalogs) return;

    const currentEpoch = epochRef.current;
    if (productionCatalogsSubscribedEpochRef.current === currentEpoch) return;
    productionCatalogsSubscribedEpochRef.current = currentEpoch;

    return subscribeProductionCatalogCollections({
      workspaceId,
      maps: mapsRef.current,
      emitters,
      cursorsMap: collectionCursorsRef.current,
      isStale: () => currentEpoch !== epochRef.current,
      onCollectionLoaded: (key) => {
        setLoadedFlags((prev) => ({ ...prev, [key]: true }));
      },
      onTailSyncDelta: (delta) => {
        setTailSyncCount((c) => Math.max(0, c + delta));
      },
      onTruncatedHistory: (truncated) => {
        setHasTruncatedHistory(truncated);
      },
      onError: (err) => {
        setListenerError(err);
      },
    });
  }, [authReady, uid, workspaceId, includeProductionCatalogs, emitters]);

  const refreshFullHistory = useCallback(async (): Promise<void> => {
    if (!authReady || !uid || !workspaceId) return;
    const targetEpoch = epochRef.current;

    setManualSyncing(true);
    try {
      const nextMaps = await fetchAllLedgerMaps(workspaceId);
      if (targetEpoch !== epochRef.current) return;

      mapsRef.current = nextMaps;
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

  const loadIngredientPriceHistory = useCallback(
    async (ingredientId?: string): Promise<void> => {
      if (!workspaceId) return;
      if (ingredientId && loadedIngredientHistoryIdsRef.current.has(ingredientId)) {
        return;
      }
      setLoadingPriceHistory(true);
      try {
        const entries = await fetchIngredientPriceHistoryEntries(workspaceId, ingredientId);
        upsertCollectionItems(mapsRef.current.ingredientPriceHistory, entries);
        if (ingredientId) {
          loadedIngredientHistoryIdsRef.current.add(ingredientId);
        }
        emitIngredientPriceHistory();
      } finally {
        setLoadingPriceHistory(false);
      }
    },
    [workspaceId, emitIngredientPriceHistory]
  );

  const loadOlderHistory = useCallback(async (): Promise<void> => {
    if (!workspaceId || loadingOlderHistory) return;
    setLoadingOlderHistory(true);
    try {
      const stillTruncated = await loadOlderPagedHistory(
        workspaceId,
        mapsRef.current,
        { sales: emitSales, saleItems: emitSaleItems, payments: emitPayments },
        collectionCursorsRef.current
      );
      setHasTruncatedHistory(stillTruncated);
    } catch (err) {
      console.warn('Erro ao carregar registros antigos:', err);
    } finally {
      setLoadingOlderHistory(false);
    }
  }, [workspaceId, loadingOlderHistory, emitSales, emitSaleItems, emitPayments]);

  const loading =
    Boolean(uid && workspaceId) &&
    (!loadedFlags.products ||
      !loadedFlags.categories ||
      !loadedFlags.customUnits ||
      !loadedFlags.paymentMethods ||
      !loadedFlags.ingredientPriceHistory ||
      !loadedFlags.customers ||
      !loadedFlags.sales ||
      !loadedFlags.saleItems ||
      !loadedFlags.payments ||
      (includeProductionCatalogs &&
        (!loadedFlags.ingredients || !loadedFlags.recipeItems || !loadedFlags.kitItems)));

  const overviewLoading =
    Boolean(uid && workspaceId) &&
    (!loadedFlags.customers ||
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

  useEffect(() => {
    if (!canEdit || !workspaceId || !includeProductionCatalogs || loading) return;
    if (autoSyncedEpochRef.current === epochRef.current) return;
    autoSyncedEpochRef.current = epochRef.current;

    syncWorkspaceKitCosts(workspaceId, mapsRef.current, emitProducts).catch((err) => {
      console.warn('Auto-sync kit costs notice:', err);
    });
  }, [
    canEdit,
    workspaceId,
    includeProductionCatalogs,
    loading,
    loadedFlags.products,
    loadedFlags.kitItems,
    loadedFlags.recipeItems,
    loadedFlags.ingredients,
    loadedFlags.customUnits,
    emitProducts,
  ]);

  function getSessionCtx(): LedgerSessionCtx {
    if (!uid || !workspaceId) throw new Error('Sessão ou empresa não carregada.');
    if (!canEdit) throw new Error('Seu perfil é somente leitura nesta empresa.');
    return { uid, workspaceId, maps: mapsRef.current, emitters };
  }

  function dedupeProductTask(dedupeKey: string | null, runner: () => Promise<string>): Promise<string> {
    if (!dedupeKey) return runner();
    const existing = inFlightProductCreationsRef.current.get(dedupeKey);
    if (existing) return existing;

    const task = runner();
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

  async function createProduct(input: ProductInput): Promise<string> {
    const ctx = getSessionCtx();
    const dedupeKey = `prod:${input.name.trim().toLowerCase()}:${(input.sku || '').trim().toLowerCase()}:${input.unitPriceCents}:${input.costPriceCents ?? 'nocost'}`;
    return dedupeProductTask(dedupeKey, () => createProductRecord(ctx, input));
  }

  async function saveProductWithRecipe(opts: {
    productId?: string;
    product: ProductInput;
    recipeItems: RecipeItemInput[];
    recipeYield: number;
    recipeNotes?: string;
    recipeCompleted?: boolean;
  }): Promise<string> {
    const ctx = getSessionCtx();
    const dedupeKey = !opts.productId
      ? `recipe:${opts.product.name.trim().toLowerCase()}:${(opts.product.sku || '').trim().toLowerCase()}:${opts.product.unitPriceCents}:${opts.recipeYield}:${opts.recipeItems.map((i) => `${i.ingredientId}_${i.quantity}_${i.unit}`).sort().join(';')}`
      : null;
    return dedupeProductTask(dedupeKey, () => saveProductWithRecipeRecord(ctx, opts));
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
    const ctx = getSessionCtx();
    const dedupeKey = !opts.productId
      ? `kit:${opts.name.trim().toLowerCase()}:${(opts.sku || '').trim().toLowerCase()}:${opts.pricingMode}:${opts.unitPriceCents}:${opts.items.map((i) => `${i.componentProductId}_${i.quantity}`).sort().join(';')}:${(opts.ingredientItems || []).map((i) => `${i.ingredientId}_${i.quantity}_${i.unit}`).sort().join(';')}`
      : null;
    return dedupeProductTask(dedupeKey, () => saveProductWithKitRecord(ctx, opts));
  }

  if (listenerError) {
    throw listenerError;
  }

  return {
    loading,
    overviewLoading,
    syncingHistory,
    hasLargeHistory,
    refreshFullHistory,
    loadingPriceHistory,
    loadIngredientPriceHistory,
    hasTruncatedHistory,
    loadingOlderHistory,
    loadOlderHistory,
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
    createCategory: (input: ProductCategoryInput) => createCategoryRecord(getSessionCtx(), input),
    updateCategory: (categoryId: string, input: ProductCategoryInput) =>
      updateCategoryRecord(getSessionCtx(), categoryId, input),
    deleteCategory: (categoryId: string) => deleteCategoryRecord(getSessionCtx(), categoryId),
    createCustomUnit: (input: CustomUnitInput) => createCustomUnitRecord(getSessionCtx(), input),
    updateCustomUnit: (unitId: string, input: CustomUnitInput) =>
      updateCustomUnitRecord(getSessionCtx(), unitId, input),
    deleteCustomUnit: (unitId: string) => deleteCustomUnitRecord(getSessionCtx(), unitId),
    createPaymentMethod: (input: WorkspacePaymentMethodInput) =>
      createPaymentMethodRecord(getSessionCtx(), input),
    updatePaymentMethod: (methodId: string, input: WorkspacePaymentMethodInput) =>
      updatePaymentMethodRecord(getSessionCtx(), methodId, input),
    deletePaymentMethod: (methodId: string) => deletePaymentMethodRecord(getSessionCtx(), methodId),
    initializeDefaultCatalogs: () => initializeDefaultCatalogsRecords(getSessionCtx()),
    createProduct,
    updateProduct: (productId: string, input: ProductInput) =>
      updateProductRecord(getSessionCtx(), productId, input),
    saveProductWithRecipe,
    saveProductWithKit,
    toggleProductActive: (product: Product) => toggleProductActiveRecord(getSessionCtx().workspaceId, product),
    toggleProductShowInSales: (product: Product) => toggleProductShowInSalesRecord(getSessionCtx(), product),
    deleteProduct: (productId: string) => deleteProductRecord(getSessionCtx(), productId),
    createIngredient: (input: IngredientInput) => createIngredientRecord(getSessionCtx(), input),
    createIngredientsBatch: (inputs: IngredientInput[]) =>
      createIngredientsBatchRecords(getSessionCtx(), inputs),
    updateIngredient: (ingredientId: string, input: IngredientInput, options?: { forceLogHistory?: boolean }) =>
      updateIngredientRecord(getSessionCtx(), ingredientId, input, options),
    deleteIngredient: (ingredientId: string) =>
      deleteIngredientRecord(
        getSessionCtx(),
        ingredientId,
        loadedIngredientHistoryIdsRef.current.has(ingredientId)
      ),
    registerIngredientsPurchase: (input: IngredientPurchaseInput) =>
      registerIngredientsPurchaseRecord(getSessionCtx(), input),
    createCustomer: (input: CustomerInput) => createCustomerRecord(getSessionCtx(), input),
    updateCustomer: (customerId: string, input: CustomerInput) =>
      updateCustomerRecord(getSessionCtx(), customerId, input),
    deleteCustomer: (customerId: string) => deleteCustomerRecord(getSessionCtx(), customerId),
    recordCustomerContact: (customerId: string, contactDate?: string, note?: string) =>
      recordCustomerContactRecord(getSessionCtx(), customerId, contactDate, note),
    clearCustomerContact: (customerId: string) =>
      clearCustomerContactRecord(getSessionCtx(), customerId),
    createCreditSale: (input: SaleInput) => createCreditSaleRecord(getSessionCtx(), input),
    updateCreditSale: (saleId: string, input: SaleInput) =>
      updateCreditSaleRecord(getSessionCtx(), saleId, input),
    cancelSale: (saleId: string) => cancelSaleRecord(getSessionCtx().workspaceId, saleId),
    deleteSaleWithItems: (saleId: string) => deleteSaleWithItemsRecord(getSessionCtx(), saleId),
    createPayment: (input: PaymentInput) => createPaymentRecord(getSessionCtx(), input),
    deletePayment: (paymentId: string) => deletePaymentRecord(getSessionCtx(), paymentId),
    importWorkspaceBackup: (
      backup: ParsedWorkspaceBackup,
      mode: 'skip_existing' | 'update_existing' = 'skip_existing'
    ) => importWorkspaceBackupRecords(getSessionCtx(), backup, mode),
    seedSampleData: () => seedSampleDataRecords(getSessionCtx()),
  };
}
