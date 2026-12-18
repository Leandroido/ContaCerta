/**
 * Helpers de observação histórica e unidades permitidas para lançamento de compra de ingredientes.
 */
import { BLUEPRINT_LIMITS } from '@/src/utils/constants';
import { getCompatibleUnits, hasWorkspaceBasicUnitsInDb } from '@/src/utils/unitConversion';
import type { CustomUnit, Ingredient, MeasureUnit, RecipeItem } from '@/src/types/ledger';

/** Compõe a nota padronizada salva no histórico de preço a partir do cabeçalho e linha da compra. */
export function buildBulkPurchaseHistoryNote(supplierOrNotes: string, itemNotes?: string): string {
  const header = supplierOrNotes.trim();
  const itemExtra = (itemNotes ?? '').trim();
  let combined = 'Entrada de compra';
  if (header && itemExtra) {
    combined = `Compra (${header}) — ${itemExtra}`;
  } else if (header) {
    combined = `Compra — ${header}`;
  } else if (itemExtra) {
    combined = `Compra — ${itemExtra}`;
  }
  return combined.slice(0, BLUEPRINT_LIMITS.INGREDIENT_NOTES_MAX);
}

/** Lista as unidades permitidas na compra do ingrediente (restringe às compatíveis se usado em receitas). */
export function getAllowedUnitsForIngredientPurchase(
  ingredient: Ingredient,
  recipeItems: RecipeItem[],
  customUnits: CustomUnit[] = []
): MeasureUnit[] {
  const hasRecipes = recipeItems.some((r) => r.ingredientId === ingredient.id);
  if (hasRecipes) {
    return getCompatibleUnits(ingredient.unit, customUnits);
  }
  const hasDbUnits = hasWorkspaceBasicUnitsInDb(customUnits);
  const allowed: MeasureUnit[] = hasDbUnits
    ? []
    : ['kg', 'g', 'lt', 'ml', 'un', 'cx', 'pct', 'm', 'par'];
  const seen = new Set(allowed.map((u) => u.toLowerCase()));
  for (const custom of customUnits) {
    const code = custom.code.trim();
    if (code && !seen.has(code.toLowerCase())) {
      seen.add(code.toLowerCase());
      allowed.push(code);
    }
  }
  if (!seen.has(ingredient.unit.toLowerCase())) {
    allowed.push(ingredient.unit);
  }
  return allowed;
}
