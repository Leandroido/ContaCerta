/**
 * Mutações de produtos, receitas, kits e insumos com deduplicação de criação em voo.
 */
import type React from 'react';
import { useRef } from 'react';
import {
  createIngredientRecord, createIngredientsBatchRecords, createProductRecord,
  deleteIngredientRecord, deleteProductRecord, registerIngredientsPurchaseRecord,
  saveProductWithKitRecord, saveProductWithRecipeRecord, toggleProductActiveRecord,
  toggleProductShowInSalesRecord, updateIngredientRecord, updateProductRecord,
  type LedgerSessionCtx,
} from '@/src/services/ledgerService';
import type {
  IngredientInput, KitItemInput, KitPricingMode,
  Product, ProductInput, RecipeItemInput,
} from '@/src/types/ledger';
import type { IngredientPurchaseInput } from '@/src/utils/ingredientAnalytics';
import {
  buildKitProductDedupeKey, buildProductDedupeKey,
  buildRecipeProductDedupeKey, runDeduplicatedTask,
} from '@/src/utils/ledgerDedupeHelpers';

/** Expõe operações de escrita para produtos, receitas, kits e insumos. */
export function useLedgerProductMutations(
  getSessionCtx: () => LedgerSessionCtx,
  loadedIngredientHistoryIdsRef: React.MutableRefObject<Set<string>>
) {
  const inFlightProductCreationsRef = useRef<Map<string, Promise<string>>>(new Map());

  async function createProduct(input: ProductInput): Promise<string> {
    const ctx = getSessionCtx();
    return runDeduplicatedTask(
      inFlightProductCreationsRef.current,
      buildProductDedupeKey(input),
      () => createProductRecord(ctx, input)
    );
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
    return runDeduplicatedTask(
      inFlightProductCreationsRef.current,
      buildRecipeProductDedupeKey(opts),
      () => saveProductWithRecipeRecord(ctx, opts)
    );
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
    return runDeduplicatedTask(
      inFlightProductCreationsRef.current,
      buildKitProductDedupeKey(opts),
      () => saveProductWithKitRecord(ctx, opts)
    );
  }

  return {
    createProduct,
    updateProduct: (id: string, input: ProductInput) => updateProductRecord(getSessionCtx(), id, input),
    saveProductWithRecipe,
    saveProductWithKit,
    toggleProductActive: (product: Product) => toggleProductActiveRecord(getSessionCtx().workspaceId, product),
    toggleProductShowInSales: (product: Product) => toggleProductShowInSalesRecord(getSessionCtx(), product),
    deleteProduct: (id: string) => deleteProductRecord(getSessionCtx(), id),
    createIngredient: (input: IngredientInput) => createIngredientRecord(getSessionCtx(), input),
    createIngredientsBatch: (inputs: IngredientInput[]) => createIngredientsBatchRecords(getSessionCtx(), inputs),
    updateIngredient: (id: string, input: IngredientInput, options?: { forceLogHistory?: boolean }) =>
      updateIngredientRecord(getSessionCtx(), id, input, options),
    deleteIngredient: (id: string) =>
      deleteIngredientRecord(getSessionCtx(), id, loadedIngredientHistoryIdsRef.current.has(id)),
    registerIngredientsPurchase: (input: IngredientPurchaseInput) =>
      registerIngredientsPurchaseRecord(getSessionCtx(), input),
  };
}
