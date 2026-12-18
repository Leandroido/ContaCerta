/**
 * Validação pura e montagem de payload para salvamento de kits e ingredientes adicionais.
 */
import type { KitDraftRow, KitIngredientDraftRow } from '@/src/types/kitModalForm';
import type {
  CustomUnit,
  Ingredient,
  KitItem,
  KitItemInput,
  Product,
  RecipeItemInput,
} from '@/src/types/ledger';
import {
  parseBRLToCents,
  parsePositiveQuantity,
  validateKitLines,
  validateRecipeLines,
} from '@/src/utils/ledger';

export type KitPayloadValidationResult =
  | {
      ok: true;
      unitPriceCents: number;
      items: KitItemInput[];
      ingredientItems: RecipeItemInput[];
    }
  | {
      ok: false;
      error: string;
    };

/** Valida campos do kit, linhas de componentes e insumos extras retornando o payload normalizado. */
export function validateAndBuildKitPayload(opts: {
  name: string;
  priceText: string;
  rows: KitDraftRow[];
  ingredientRows: KitIngredientDraftRow[];
  productsById: Map<string, Product>;
  ingredientsById: Map<string, Ingredient>;
  editingKitId?: string;
  kitItems: KitItem[];
  customUnits: CustomUnit[];
  hasIncompatibleIngredientUnits: boolean;
}): KitPayloadValidationResult {
  if (!opts.name.trim()) {
    return { ok: false, error: 'Informe o nome do kit.' };
  }

  const unitPriceCents = parseBRLToCents(opts.priceText);
  if (unitPriceCents === null) {
    return { ok: false, error: 'Informe um preço de venda válido (pode ser R$ 0,00).' };
  }

  const items: KitItemInput[] = [];
  for (const row of opts.rows) {
    const comp = opts.productsById.get(row.componentProductId);
    const qty = parsePositiveQuantity(row.quantityText);
    if (qty === null) {
      return { ok: false, error: `Informe uma quantidade válida para "${comp?.name ?? 'produto'}".` };
    }
    items.push({ componentProductId: row.componentProductId, quantity: qty });
  }

  const linesCheck = validateKitLines(items, opts.productsById, opts.editingKitId, opts.kitItems);
  if (!linesCheck.valid) {
    return { ok: false, error: linesCheck.errors[0] };
  }

  const ingredientItems: RecipeItemInput[] = [];
  for (const row of opts.ingredientRows) {
    if (!row.ingredientId) {
      return { ok: false, error: 'Selecione um ingrediente em todas as linhas adicionais do kit.' };
    }
    const ing = opts.ingredientsById.get(row.ingredientId);
    const qty = parsePositiveQuantity(row.quantityText);
    if (qty === null) {
      return { ok: false, error: `Informe uma quantidade válida para o ingrediente "${ing?.name ?? 'ingrediente'}".` };
    }
    ingredientItems.push({ ingredientId: row.ingredientId, quantity: qty, unit: row.unit });
  }

  if (ingredientItems.length > 0) {
    const ingCheck = validateRecipeLines(ingredientItems, opts.ingredientsById, 1, opts.customUnits);
    if (!ingCheck.valid) {
      return { ok: false, error: ingCheck.errors[0] };
    }
    if (opts.hasIncompatibleIngredientUnits) {
      return { ok: false, error: 'Corrija as unidades incompatíveis nos ingredientes adicionais do kit.' };
    }
  }

  return { ok: true, unitPriceCents, items, ingredientItems };
}
