/**
 * Hook de estado em memória, mapas indexados e emissores das coleções do livro-razão.
 */
import { useCallback, useMemo, useRef, useState } from 'react';
import type { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import {
  sortCategories, sortCustomers, sortCustomUnits, sortIngredientPriceHistory,
  sortIngredients, sortKitItems, sortPaymentMethods, sortPayments,
  sortProducts, sortRecipeItems, sortSaleItems, sortSales,
  type LedgerCollectionKey,
} from '@/src/services/firestoreMappers';
import { createEmptyLedgerMaps, type LedgerEmitters, type LedgerMaps } from '@/src/services/ledgerService';
import type {
  Customer, CustomUnit, Ingredient, IngredientPriceHistoryEntry,
  KitItem, Payment, Product, ProductCategory,
  RecipeItem, Sale, SaleItem, WorkspacePaymentMethod,
} from '@/src/types/ledger';
import { createDefaultLoadedFlags } from '@/src/utils/ledgerLoadingHelpers';

/** Gerencia arrays ordenados, referências de mapas Firestore, cursores e emissores reativos. */
export function useLedgerCollectionsState() {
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
  const [listenerError, setListenerError] = useState<Error | null>(null);
  const [hasTruncatedHistory, setHasTruncatedHistory] = useState(false);
  const [loadedFlags, setLoadedFlags] = useState<Record<LedgerCollectionKey, boolean>>(createDefaultLoadedFlags);

  const collectionCursorsRef = useRef<Map<string, QueryDocumentSnapshot<DocumentData>>>(new Map());
  const loadedIngredientHistoryIdsRef = useRef<Set<string>>(new Set());
  const mapsRef = useRef<LedgerMaps>(createEmptyLedgerMaps());

  const emitters = useMemo<LedgerEmitters>(
    () => ({
      products: () => setProducts(sortProducts(Array.from(mapsRef.current.products.values()))),
      categories: () => setCategories(sortCategories(Array.from(mapsRef.current.categories.values()))),
      customUnits: () => setCustomUnits(sortCustomUnits(Array.from(mapsRef.current.customUnits.values()))),
      paymentMethods: () => setPaymentMethods(sortPaymentMethods(Array.from(mapsRef.current.paymentMethods.values()))),
      ingredients: () => setIngredients(sortIngredients(Array.from(mapsRef.current.ingredients.values()))),
      ingredientPriceHistory: () =>
        setIngredientPriceHistory(sortIngredientPriceHistory(Array.from(mapsRef.current.ingredientPriceHistory.values()))),
      recipeItems: () => setRecipeItems(sortRecipeItems(Array.from(mapsRef.current.recipeItems.values()))),
      kitItems: () => setKitItems(sortKitItems(Array.from(mapsRef.current.kitItems.values()))),
      customers: () => setCustomers(sortCustomers(Array.from(mapsRef.current.customers.values()))),
      sales: () => setSales(sortSales(Array.from(mapsRef.current.sales.values()))),
      saleItems: () => setSaleItems(sortSaleItems(Array.from(mapsRef.current.saleItems.values()))),
      payments: () => setPayments(sortPayments(Array.from(mapsRef.current.payments.values()))),
    }),
    []
  );

  const emitAll = useCallback(() => {
    Object.values(emitters).forEach((emit) => emit());
  }, [emitters]);

  const resetTracking = useCallback(() => {
    mapsRef.current = createEmptyLedgerMaps();
    setTailSyncCount(0);
    setListenerError(null);
    collectionCursorsRef.current.clear();
    setHasTruncatedHistory(false);
    loadedIngredientHistoryIdsRef.current.clear();
    setLoadedFlags(createDefaultLoadedFlags());
  }, []);

  const clearAllCollections = useCallback(() => {
    setProducts([]); setCategories([]); setCustomUnits([]); setPaymentMethods([]);
    setIngredients([]); setIngredientPriceHistory([]); setRecipeItems([]); setKitItems([]);
    setCustomers([]); setSales([]); setSaleItems([]); setPayments([]);
  }, []);

  return {
    products, categories, customUnits, paymentMethods,
    ingredients, ingredientPriceHistory, recipeItems, kitItems,
    customers, sales, saleItems, payments,
    tailSyncCount, setTailSyncCount, listenerError, setListenerError,
    hasTruncatedHistory, setHasTruncatedHistory, loadedFlags, setLoadedFlags,
    collectionCursorsRef, loadedIngredientHistoryIdsRef, mapsRef,
    emitters, emitAll, resetTracking, clearAllCollections,
  };
}
