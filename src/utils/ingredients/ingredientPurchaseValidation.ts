/**
 * Validação completa de lançamento de compra em lote de ingredientes.
 */
import { BLUEPRINT_LIMITS } from '@/src/utils/constants';
import {
  convertQuantityBetweenUnits,
  type CustomUnitConversionSpec,
  getCompatibleUnits,
  isValidMeasureUnit,
} from '@/src/utils/unitConversion';
import type { Ingredient, RecipeItem } from '@/src/types/ledger';
import type {
  IngredientPurchaseInput,
  NormalizedIngredientPurchaseLine,
} from '@/src/utils/ingredients/ingredientAnalyticsTypes';
import { buildBulkPurchaseHistoryNote } from '@/src/utils/ingredients/ingredientPurchaseHelpers';

/** Valida data, duplicidades, compatibilidade de unidade e valores de uma compra em lote. */
export function validateBulkIngredientPurchase(
  input: IngredientPurchaseInput,
  ingredientsById: Map<string, Ingredient>,
  recipeItems: RecipeItem[],
  customUnits: ReadonlyArray<CustomUnitConversionSpec> = []
): {
  valid: boolean;
  errors: string[];
  normalizedLines: NormalizedIngredientPurchaseLine[];
  totalSpentCents: number;
  purchaseDate: string;
} {
  const errors: string[] = [];
  const purchaseDate = input.purchaseDate.trim();
  if (!BLUEPRINT_LIMITS.ISO_DATE_PATTERN.test(purchaseDate)) {
    errors.push('Informe uma data da compra válida.');
  }

  if (!input.items || input.items.length === 0) {
    errors.push('Adicione pelo menos um ingrediente na compra.');
  } else if (input.items.length > 60) {
    errors.push('Registre no máximo 60 ingredientes por lançamento de compra.');
  }

  const seenIngredientIds = new Set<string>();
  const normalizedLines: NormalizedIngredientPurchaseLine[] = [];
  let totalSpentCents = 0;

  for (let idx = 0; idx < (input.items?.length ?? 0); idx += 1) {
    const line = input.items[idx];
    const lineNum = idx + 1;
    const ing = ingredientsById.get(line.ingredientId);
    if (!ing) {
      errors.push(`Item ${lineNum}: selecione um ingrediente válido.`);
      continue;
    }
    if (seenIngredientIds.has(ing.id)) {
      errors.push(`O ingrediente "${ing.name}" foi informado mais de uma vez nesta compra. Agrupe em uma única linha.`);
      continue;
    }
    seenIngredientIds.add(ing.id);

    if (!isValidMeasureUnit(line.unit)) {
      errors.push(`Item ${lineNum} (${ing.name}): unidade de medida inválida.`);
      continue;
    }
    const usedInRecipes = recipeItems.some((r) => r.ingredientId === ing.id);
    if (usedInRecipes && convertQuantityBetweenUnits(1, line.unit, ing.unit, customUnits) === null) {
      errors.push(
        `"${ing.name}" está em receitas com unidade "${ing.unit}". Use uma medida compatível (${getCompatibleUnits(ing.unit, customUnits).join(', ')}).`
      );
      continue;
    }
    const cleanQty = Math.round(Number(line.packageQuantity) * 10000) / 10000;
    if (!Number.isFinite(cleanQty) || cleanQty <= 0 || cleanQty > 100000) {
      errors.push(`Item ${lineNum} (${ing.name}): quantidade comprada inválida.`);
      continue;
    }
    const cleanPriceCents = Math.round(Number(line.packagePriceCents));
    if (!Number.isFinite(cleanPriceCents) || cleanPriceCents < 0 || cleanPriceCents > 100000000) {
      errors.push(`Item ${lineNum} (${ing.name}): valor pago inválido.`);
      continue;
    }

    totalSpentCents += cleanPriceCents;
    normalizedLines.push({
      ingredientId: ing.id, ingredient: ing, packageQuantity: cleanQty, unit: line.unit,
      packagePriceCents: cleanPriceCents,
      historyNotes: buildBulkPurchaseHistoryNote(input.supplierOrNotes, line.notes),
    });
  }

  return { valid: errors.length === 0, errors, normalizedLines, totalSpentCents, purchaseDate };
}
