/**
 * Hook de cálculos derivados, catálogos indexados e resumo financeiro em tempo real do kit.
 */
import { useMemo } from 'react';
import type { KitDraftRow, KitIngredientDraftRow } from '@/src/types/kitModalForm';
import type {
  CustomUnit,
  Ingredient,
  KitItemInput,
  KitPricingMode,
  Product,
  ProductCategory,
  RecipeItemInput,
} from '@/src/types/ledger';
import { filterAvailableKitProducts } from '@/src/utils/kitModalHelpers';
import {
  collectProductCategories,
  computeKitPricingSummary,
  MEASURE_UNITS,
  mergeUnitOptions,
  parseBRLToCents,
  parsePositiveQuantity,
  PRODUCT_UNITS,
} from '@/src/utils/ledger';

interface UseKitDerivedSummaryOptions {
  products: Product[];
  categories: ProductCategory[];
  customUnits: CustomUnit[];
  ingredients: Ingredient[];
  editingKit: Product | null;
  productQuery: string;
  priceText: string;
  pricingMode: KitPricingMode;
  rows: KitDraftRow[];
  ingredientRows: KitIngredientDraftRow[];
}

/** Calcula opções de seleção, produtos filtrados, resumo de custo sugerido e lucro estimado. */
export function useKitDerivedSummary({
  products, categories, customUnits, ingredients, editingKit,
  productQuery, priceText, pricingMode, rows, ingredientRows,
}: UseKitDerivedSummaryOptions) {
  const unitOptions = useMemo(() => mergeUnitOptions(PRODUCT_UNITS, customUnits), [customUnits]);
  const measureUnitOptions = useMemo(() => mergeUnitOptions(MEASURE_UNITS, customUnits), [customUnits]);
  const categoryOptions = useMemo(
    () => collectProductCategories(products, [...categories, 'Kits']),
    [products, categories]
  );

  const productsById = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const ingredientsById = useMemo(() => new Map(ingredients.map((i) => [i.id, i])), [ingredients]);
  const selectedProductIds = useMemo(() => new Set(rows.map((r) => r.componentProductId)), [rows]);

  const availableProducts = useMemo(
    () => filterAvailableKitProducts(products, editingKit, selectedProductIds, productQuery),
    [products, editingKit, selectedProductIds, productQuery]
  );

  const parsedLines = useMemo<KitItemInput[]>(
    () =>
      rows.map((row) => ({
        componentProductId: row.componentProductId,
        quantity: parsePositiveQuantity(row.quantityText) ?? 0,
      })),
    [rows]
  );

  const parsedIngredientLines = useMemo<RecipeItemInput[]>(
    () =>
      ingredientRows
        .filter((row) => Boolean(row.ingredientId))
        .map((row) => ({
          ingredientId: row.ingredientId,
          quantity: parsePositiveQuantity(row.quantityText) ?? 0,
          unit: row.unit,
        })),
    [ingredientRows]
  );

  const liveSummary = useMemo(
    () =>
      computeKitPricingSummary(
        parsedLines,
        productsById,
        pricingMode,
        parsedIngredientLines,
        ingredientsById,
        customUnits
      ),
    [parsedLines, productsById, pricingMode, parsedIngredientLines, ingredientsById, customUnits]
  );

  const parsedSellingPriceCents = useMemo(() => parseBRLToCents(priceText), [priceText]);
  const liveProfitCents =
    parsedSellingPriceCents !== null && liveSummary.costPriceCents !== undefined
      ? parsedSellingPriceCents - liveSummary.costPriceCents
      : null;

  return {
    unitOptions,
    measureUnitOptions,
    categoryOptions,
    productsById,
    ingredientsById,
    selectedProductIds,
    availableProducts,
    liveSummary,
    parsedSellingPriceCents,
    liveProfitCents,
  };
}
