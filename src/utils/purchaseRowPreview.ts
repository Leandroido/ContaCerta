import { computeNormalizedUnitCostCents } from '@/src/utils/ingredientAnalytics';
import { parseBRLToCents, parsePositiveQuantity } from '@/src/utils/ledger';
import type { CustomUnit, Ingredient, MeasureUnit } from '@/src/types/ledger';

export interface PurchaseRowCostPreview {
  newNormalizedCostCents: number | null;
  oldNormalizedCostCents: number | null;
  deltaPct: number | null;
}

/**
 * Calcula prévia de custo unitário normalizado e variação percentual de uma linha de compra.
 */
export function computePurchaseRowCostPreview(
  ingredient: Ingredient | undefined,
  quantityText: string,
  priceText: string,
  rowUnit: MeasureUnit,
  customUnits: CustomUnit[]
): PurchaseRowCostPreview {
  if (!ingredient) {
    return { newNormalizedCostCents: null, oldNormalizedCostCents: null, deltaPct: null };
  }
  const draftQty = parsePositiveQuantity(quantityText);
  const draftPrice = parseBRLToCents(priceText);
  if (draftQty === null || draftPrice === null) {
    return { newNormalizedCostCents: null, oldNormalizedCostCents: null, deltaPct: null };
  }

  const newNormalizedCostCents = computeNormalizedUnitCostCents(
    draftPrice, draftQty, rowUnit, ingredient.unit, customUnits
  );
  const oldNormalizedCostCents = computeNormalizedUnitCostCents(
    ingredient.packagePriceCents, ingredient.packageQuantity, ingredient.unit, ingredient.unit, customUnits
  );
  const deltaPct =
    newNormalizedCostCents !== null && oldNormalizedCostCents !== null && oldNormalizedCostCents > 0
      ? ((newNormalizedCostCents - oldNormalizedCostCents) / oldNormalizedCostCents) * 100
      : null;

  return { newNormalizedCostCents, oldNormalizedCostCents, deltaPct };
}
