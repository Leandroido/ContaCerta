/**
 * Cálculo puro de custos de linhas de ingredientes e resumos de ficha técnica (receita).
 */
import type {
  Ingredient,
  RecipeCostSummary,
  RecipeLineCostBreakdown,
} from '@/src/types/ledger';
import {
  areUnitsCompatible,
  convertQuantityBetweenUnits,
  type CustomUnitConversionSpec,
} from '@/src/utils/unitConversion';

export type { RecipeCostSummary, RecipeLineCostBreakdown };

/** Calcula o custo proporcional de uma linha de ingrediente convertendo unidades compatíveis. */
export function computeIngredientLineCost(
  recipeQuantity: number,
  recipeUnit: string,
  ingredient: Pick<Ingredient, 'unit' | 'packageQuantity' | 'packagePriceCents'>,
  customUnits: ReadonlyArray<CustomUnitConversionSpec> = []
): { compatible: boolean; exactCents: number; roundedCents: number } {
  if (
    !Number.isFinite(recipeQuantity) ||
    recipeQuantity <= 0 ||
    !Number.isFinite(ingredient.packageQuantity) ||
    ingredient.packageQuantity <= 0 ||
    !Number.isFinite(ingredient.packagePriceCents) ||
    ingredient.packagePriceCents < 0
  ) {
    return {
      compatible: areUnitsCompatible(recipeUnit, ingredient.unit, customUnits),
      exactCents: 0,
      roundedCents: 0,
    };
  }

  const convertedQty = convertQuantityBetweenUnits(recipeQuantity, recipeUnit, ingredient.unit, customUnits);
  if (convertedQty === null) {
    return { compatible: false, exactCents: 0, roundedCents: 0 };
  }

  const exactCents = (convertedQty / ingredient.packageQuantity) * ingredient.packagePriceCents;
  return {
    compatible: true,
    exactCents,
    roundedCents: Math.round(exactCents),
  };
}

/** Consolida o custo total do lote e o custo unitário de uma receita a partir dos ingredientes cadastrados. */
export function computeRecipeCostSummary(
  recipeLines: Array<{ ingredientId: string; quantity: number; unit: string }>,
  ingredientsById: Map<string, Ingredient>,
  recipeYield: number = 1,
  customUnits: ReadonlyArray<CustomUnitConversionSpec> = []
): RecipeCostSummary {
  const safeYield = Number.isFinite(recipeYield) && recipeYield > 0 ? recipeYield : 1;
  let totalExactCents = 0;
  let hasIncompatibleUnits = false;
  let missingIngredientsCount = 0;
  const lines: RecipeLineCostBreakdown[] = [];

  for (const line of recipeLines) {
    const ingredient = ingredientsById.get(line.ingredientId);
    if (!ingredient) {
      missingIngredientsCount += 1;
      lines.push({
        ingredientId: line.ingredientId,
        compatible: false,
        missingIngredient: true,
        exactCents: 0,
        roundedCents: 0,
      });
      continue;
    }

    const res = computeIngredientLineCost(line.quantity, line.unit, ingredient, customUnits);
    if (!res.compatible) hasIncompatibleUnits = true;
    else totalExactCents += res.exactCents;

    lines.push({
      ingredientId: line.ingredientId,
      compatible: res.compatible,
      missingIngredient: false,
      exactCents: res.exactCents,
      roundedCents: res.roundedCents,
    });
  }

  return {
    batchCostCents: Math.round(totalExactCents),
    unitCostCents: Math.round(totalExactCents / safeYield),
    recipeYield: safeYield,
    hasIncompatibleUnits,
    missingIngredientsCount,
    lines,
  };
}
