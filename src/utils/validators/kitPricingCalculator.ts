/**
 * Cálculo puro de preço de venda e custo consolidado de kits (com componentes e ingredientes extras).
 */
import type { Ingredient, KitPricingMode, Product } from '@/src/types/ledger';
import type { CustomUnitConversionSpec } from '@/src/utils/unitConversion';
import type { KitLineSummary, KitPricingSummary } from '@/src/utils/validators/kitPricingTypes';
import { computeRecipeCostSummary } from '@/src/utils/validators/recipeCostCalculator';

export type { KitLineSummary, KitPricingSummary };

function summarizeKitComponents(
  kitLines: Array<{ componentProductId: string; quantity: number }>,
  productsById: Map<string, Product>
) {
  let totalQuantity = 0;
  let sumPriceCents = 0;
  let sumCostCentsAccumulator = 0;
  let allComponentsHaveCost = kitLines.length > 0;
  let missingProductsCount = 0;
  let nestedKitsCount = 0;
  const lines: KitLineSummary[] = [];

  for (const line of kitLines) {
    const qty = Number.isFinite(line.quantity) && line.quantity > 0 ? line.quantity : 0;
    const comp = productsById.get(line.componentProductId);

    if (!comp) {
      missingProductsCount += 1;
      allComponentsHaveCost = false;
      lines.push({ componentProductId: line.componentProductId, missingProduct: true, isNestedKit: false, quantity: qty, unitPriceCents: 0, subtotalPriceCents: 0 });
      continue;
    }

    if (comp.isKit) nestedKitsCount += 1;
    const subtotalPriceCents = Math.round(qty * comp.unitPriceCents);
    sumPriceCents += subtotalPriceCents;
    totalQuantity += qty;

    let subtotalCostCents: number | undefined;
    if (comp.costPriceCents !== undefined) {
      subtotalCostCents = Math.round(qty * comp.costPriceCents);
      sumCostCentsAccumulator += subtotalCostCents;
    } else {
      allComponentsHaveCost = false;
    }

    lines.push({
      componentProductId: line.componentProductId, missingProduct: false, isNestedKit: Boolean(comp.isKit),
      quantity: qty, unitPriceCents: comp.unitPriceCents, subtotalPriceCents,
      unitCostCents: comp.costPriceCents, subtotalCostCents,
    });
  }

  return { totalQuantity, sumPriceCents, sumCostCentsAccumulator, allComponentsHaveCost, missingProductsCount, nestedKitsCount, lines };
}

/** Calcula preço e custo de um kit considerando soma ou média dos produtos e ingredientes extras. */
export function computeKitPricingSummary(
  kitLines: Array<{ componentProductId: string; quantity: number }>,
  productsById: Map<string, Product>,
  pricingMode: KitPricingMode = 'sum',
  ingredientLines: ReadonlyArray<{ ingredientId: string; quantity: number; unit: string }> = [],
  ingredientsById: Map<string, Ingredient> = new Map(),
  customUnits: ReadonlyArray<CustomUnitConversionSpec> = []
): KitPricingSummary {
  const c = summarizeKitComponents(kitLines, productsById);
  const validCount = c.lines.filter((l) => !l.missingProduct && l.quantity > 0).length;
  const averagePriceCents = validCount > 0 ? Math.round(c.sumPriceCents / validCount) : 0;
  const unitPriceCents = pricingMode === 'average' ? averagePriceCents : c.sumPriceCents;
  const productsSumCostCents = c.allComponentsHaveCost ? c.sumCostCentsAccumulator : undefined;
  const productsAverageCostCents =
    c.allComponentsHaveCost && validCount > 0 ? Math.round(c.sumCostCentsAccumulator / validCount) : undefined;
  const productsCostCents = c.allComponentsHaveCost
    ? pricingMode === 'average' ? productsAverageCostCents : productsSumCostCents
    : undefined;

  const ing = ingredientLines.length > 0 ? computeRecipeCostSummary([...ingredientLines], ingredientsById, 1, customUnits) : null;
  const ingredientsCostCents = ing ? ing.batchCostCents : 0;
  const hasIncompatibleIngredientUnits = ing ? ing.hasIncompatibleUnits : false;
  const missingIngredientsCount = ing ? ing.missingIngredientsCount : 0;
  const hasValidIng = c.allComponentsHaveCost && !hasIncompatibleIngredientUnits && missingIngredientsCount === 0;
  const sumCostCents = hasValidIng && productsSumCostCents !== undefined ? productsSumCostCents + ingredientsCostCents : undefined;
  const averageCostCents = hasValidIng && productsAverageCostCents !== undefined ? productsAverageCostCents + ingredientsCostCents : undefined;
  const costPriceCents = hasValidIng ? (pricingMode === 'average' ? averageCostCents : sumCostCents) : undefined;

  return {
    pricingMode, itemCount: kitLines.length, totalQuantity: c.totalQuantity, sumPriceCents: c.sumPriceCents,
    averagePriceCents, unitPriceCents, productsSumCostCents, productsAverageCostCents, productsCostCents,
    ingredientsCostCents, hasIncompatibleIngredientUnits, missingIngredientsCount, sumCostCents, averageCostCents,
    costPriceCents, allComponentsHaveCost: c.allComponentsHaveCost, missingProductsCount: c.missingProductsCount,
    nestedKitsCount: c.nestedKitsCount, lines: c.lines,
  };
}
