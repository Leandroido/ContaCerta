/**
 * Validador de linhas de ingredientes e rendimento de receitas (fichas técnicas).
 */
import type { Ingredient, RecipeItemInput } from '@/src/types/ledger';
import { BLUEPRINT_LIMITS } from '@/src/utils/constants';
import {
  areUnitsCompatible,
  isValidMeasureUnit,
  type CustomUnitConversionSpec,
} from '@/src/utils/unitConversion';

/** Valida integridade, quantidades e compatibilidade de unidades das linhas de uma receita. */
export function validateRecipeLines(
  lines: RecipeItemInput[],
  ingredientsById: Map<string, Ingredient>,
  recipeYield: number,
  customUnits: ReadonlyArray<CustomUnitConversionSpec> = []
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  if (!Number.isFinite(recipeYield) || recipeYield <= 0 || recipeYield > BLUEPRINT_LIMITS.SALE_QTY_MAX) {
    errors.push('Informe um rendimento da receita maior que zero.');
  }
  if (lines.length > BLUEPRINT_LIMITS.RECIPE_MAX_ITEMS) {
    errors.push(`Máximo de ${BLUEPRINT_LIMITS.RECIPE_MAX_ITEMS} ingredientes por receita.`);
  }

  for (const line of lines) {
    if (!line.ingredientId || !BLUEPRINT_LIMITS.ID_PATTERN.test(line.ingredientId)) {
      errors.push('Selecione um ingrediente válido em todas as linhas da receita.');
      break;
    }
    const ingredient = ingredientsById.get(line.ingredientId);
    if (!ingredient) {
      errors.push('Um dos ingredientes selecionados na receita não foi encontrado.');
      break;
    }
    if (!Number.isFinite(line.quantity) || line.quantity <= 0 || line.quantity > BLUEPRINT_LIMITS.INGREDIENT_QTY_MAX) {
      errors.push(`Informe uma quantidade válida para "${ingredient.name}".`);
      break;
    }
    if (!isValidMeasureUnit(line.unit)) {
      errors.push(`Unidade inválida para "${ingredient.name}".`);
      break;
    }
    if (!areUnitsCompatible(line.unit, ingredient.unit, customUnits)) {
      errors.push(
        `A unidade "${line.unit}" não é compatível com "${ingredient.unit}" do ingrediente "${ingredient.name}".`
      );
      break;
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}
