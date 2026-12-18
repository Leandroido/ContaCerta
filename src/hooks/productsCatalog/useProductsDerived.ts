/**
 * Mantém filtros, mapas indexados e resumos financeiros derivados do catálogo de produtos.
 */
import { useMemo, useState } from 'react';
import type {
  CustomUnit,
  Ingredient,
  KitItem,
  Product,
  ProductCategory,
  RecipeItem,
} from '@/src/types/ledger';
import type { ProductFormState, RecipeDraftRow } from '@/src/types/productsCatalog';
import {
  collectProductCategories,
  computeRecipeCostSummary,
  MEASURE_UNITS,
  mergeUnitOptions,
  parseBRLToCents,
  parsePositiveQuantity,
  PRODUCT_UNITS,
} from '@/src/utils/ledger';

export function useProductsDerived(opts: {
  products: Product[];
  categories: ProductCategory[];
  customUnits: CustomUnit[];
  recipeItems: RecipeItem[];
  kitItems: KitItem[];
  form: ProductFormState;
  recipeRows: RecipeDraftRow[];
  ingredientsById: Map<string, Ingredient>;
}) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');

  const recipeItemsByProductId = useMemo(() => {
    const map = new Map<string, RecipeItem[]>();
    for (const r of opts.recipeItems) {
      const list = map.get(r.productId) ?? [];
      list.push(r);
      map.set(r.productId, list);
    }
    return map;
  }, [opts.recipeItems]);

  const kitItemsByKitId = useMemo(() => {
    const map = new Map<string, KitItem[]>();
    for (const k of opts.kitItems) {
      const list = map.get(k.kitProductId) ?? [];
      list.push(k);
      map.set(k.kitProductId, list);
    }
    return map;
  }, [opts.kitItems]);

  const productsById = useMemo(() => {
    const map = new Map<string, Product>();
    for (const p of opts.products) map.set(p.id, p);
    return map;
  }, [opts.products]);

  const productUnitOptions = useMemo(() => mergeUnitOptions(PRODUCT_UNITS, opts.customUnits), [opts.customUnits]);
  const measureUnitOptions = useMemo(() => mergeUnitOptions(MEASURE_UNITS, opts.customUnits), [opts.customUnits]);
  const categoryOptions = useMemo(() => collectProductCategories(opts.products, opts.categories), [opts.products, opts.categories]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return opts.products.filter((p) => {
      if (statusFilter === 'active' && !p.active) return false;
      if (statusFilter === 'inactive' && p.active) return false;
      if (categoryFilter !== 'all' && p.category !== categoryFilter) return false;
      if (q && !p.name.toLowerCase().includes(q) && !p.sku.toLowerCase().includes(q) && !p.category.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [opts.products, search, statusFilter, categoryFilter]);

  const parsedDraftRecipeLines = useMemo(
    () => opts.recipeRows.map((r) => ({ key: r.key, ingredientId: r.ingredientId, quantity: parsePositiveQuantity(r.quantityText) ?? 0, unit: r.unit })),
    [opts.recipeRows]
  );
  const parsedYield = parsePositiveQuantity(opts.form.recipeYieldText) ?? 1;
  const liveRecipeSummary = useMemo(
    () => (opts.recipeRows.length === 0 ? null : computeRecipeCostSummary(parsedDraftRecipeLines, opts.ingredientsById, parsedYield, opts.customUnits)),
    [opts.recipeRows.length, parsedDraftRecipeLines, opts.ingredientsById, parsedYield, opts.customUnits]
  );

  const sellingPriceCentsDraft = parseBRLToCents(opts.form.priceText);
  const manualCostCentsDraft = opts.form.manualCostText.trim() ? parseBRLToCents(opts.form.manualCostText) : undefined;
  const effectiveDraftCostCents =
    opts.recipeRows.length > 0 ? liveRecipeSummary?.unitCostCents : manualCostCentsDraft !== null ? manualCostCentsDraft : undefined;

  return {
    search, setSearch, statusFilter, setStatusFilter, categoryFilter, setCategoryFilter,
    recipeItemsByProductId, kitItemsByKitId, productsById,
    productUnitOptions, measureUnitOptions, categoryOptions, filteredProducts,
    liveRecipeSummary, sellingPriceCentsDraft, effectiveDraftCostCents,
  };
}
