import type { LedgerSessionCtx } from '@/src/services/ledger/ledgerTypes';
import type { KitItem, KitItemInput, KitPricingMode, Product, RecipeItemInput } from '@/src/types/ledger';
import {
  computeKitPricingSummary,
  validateKitLines,
  validateProductInput,
  validateRecipeLines,
} from '@/src/utils/ledger';

export interface SaveProductWithKitOptions {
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

/**
 * Valida componentes, insumos extras e dados cadastrais do kit, calculando o custo consolidado.
 */
export function validateAndPrepareKitSave(
  ctx: LedgerSessionCtx,
  opts: SaveProductWithKitOptions
): {
  allCurrentKitItems: KitItem[];
  extraIngredientLines: RecipeItemInput[];
  existingLocalProduct: Product | undefined;
  resolvedShowInSales: boolean;
  sanitizedBaseFields: Omit<
    ReturnType<typeof validateProductInput>['sanitized'],
    'costPriceCents' | 'isKit' | 'kitPricingMode'
  >;
  sanitizedCostPriceCents: number | undefined;
} {
  const allCurrentKitItems = Array.from(ctx.maps.kitItems.values());
  const linesCheck = validateKitLines(opts.items, ctx.maps.products, opts.productId, allCurrentKitItems);
  if (!linesCheck.valid) throw new Error(linesCheck.errors[0]);

  const extraIngredientLines = opts.ingredientItems ?? [];
  const currentCustomUnits = Array.from(ctx.maps.customUnits.values());
  if (extraIngredientLines.length > 0) {
    const ingCheck = validateRecipeLines(extraIngredientLines, ctx.maps.ingredients, 1, currentCustomUnits);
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

  const {
    costPriceCents: sanitizedCostPriceCents,
    isKit: _ignoredIsKit,
    kitPricingMode: _ignoredKitMode,
    ...sanitizedBaseFields
  } = productCheck.sanitized;

  return {
    allCurrentKitItems,
    extraIngredientLines,
    existingLocalProduct,
    resolvedShowInSales,
    sanitizedBaseFields,
    sanitizedCostPriceCents,
  };
}
