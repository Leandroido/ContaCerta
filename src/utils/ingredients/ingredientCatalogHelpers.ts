import { centsToInputString, parseBRLToCents, parsePositiveQuantity } from '@/src/utils/ledger';
import type {
  Ingredient,
  IngredientInput,
  IngredientPriceHistoryEntry,
  MeasureUnit,
  RecipeItem,
} from '@/src/types/ledger';

/** Estado textual do formulário de cadastro ou edição de ingrediente. */
export interface IngredientFormState {
  name: string;
  unit: MeasureUnit;
  packageQuantityText: string;
  packagePriceText: string;
  recordedDate: string;
  notes: string;
}

/** Cria o estado inicial em branco para o formulário de ingrediente. */
export function createEmptyIngredientForm(todayIso: string): IngredientFormState {
  return { name: '', unit: 'kg', packageQuantityText: '1', packagePriceText: '', recordedDate: todayIso, notes: '' };
}

/** Converte um ingrediente existente para o estado textual editável do formulário. */
export function buildIngredientFormFromItem(ing: Ingredient, todayIso: string): IngredientFormState {
  return {
    name: ing.name,
    unit: ing.unit,
    packageQuantityText: String(ing.packageQuantity).replace('.', ','),
    packagePriceText: centsToInputString(ing.packagePriceCents),
    recordedDate: todayIso,
    notes: ing.notes,
  };
}

/** Mapeia quais produtos distintos utilizam cada ingrediente em receita. */
export function buildRecipeCountByIngredientId(recipeItems: RecipeItem[]): Map<string, Set<string>> {
  const map = new Map<string, Set<string>>();
  for (const r of recipeItems) {
    const set = map.get(r.ingredientId) ?? new Set<string>();
    set.add(r.productId);
    map.set(r.ingredientId, set);
  }
  return map;
}

/** Agrupa e ordena (mais recente primeiro) o histórico de preços por ingrediente. */
export function groupHistoryByIngredientId(
  entries: IngredientPriceHistoryEntry[]
): Map<string, IngredientPriceHistoryEntry[]> {
  const map = new Map<string, IngredientPriceHistoryEntry[]>();
  for (const h of entries) {
    const list = map.get(h.ingredientId) ?? [];
    list.push(h);
    map.set(h.ingredientId, list);
  }
  for (const list of map.values()) {
    list.sort((a, b) => b.recordedDate.localeCompare(a.recordedDate) || b.createdAtMs - a.createdAtMs);
  }
  return map;
}

/** Filtra ingredientes pelo nome ou observações ignorando maiúsculas/minúsculas. */
export function filterIngredientsByQuery(ingredients: Ingredient[], query: string): Ingredient[] {
  const q = query.trim().toLowerCase();
  if (!q) return ingredients;
  return ingredients.filter((ing) => ing.name.toLowerCase().includes(q) || ing.notes.toLowerCase().includes(q));
}

/** Valida campos numéricos e monetários do formulário de ingrediente gerando o payload de envio. */
export function parseIngredientFormPayload(
  form: IngredientFormState,
  todayIso: string
): { payload: IngredientInput } | { error: string } {
  const qty = parsePositiveQuantity(form.packageQuantityText);
  if (qty === null) return { error: 'Informe uma quantidade de referência válida (maior que zero).' };
  const priceCents = parseBRLToCents(form.packagePriceText);
  if (priceCents === null) return { error: 'Informe um preço válido (ex.: 24,50).' };
  return {
    payload: {
      name: form.name, unit: form.unit, packageQuantity: qty, packagePriceCents: priceCents,
      notes: form.notes, recordedDate: form.recordedDate || todayIso,
    },
  };
}
