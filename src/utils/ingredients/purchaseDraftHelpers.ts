import { formatBRL, centsToInputString, parseBRLToCents, parsePositiveQuantity } from '@/src/utils/ledger';
import type { IngredientPurchaseInput } from '@/src/utils/ingredientAnalytics';
import type { Ingredient, MeasureUnit, RecipeItem } from '@/src/types/ledger';

/** Linha de rascunho de um item na compra múltipla de ingredientes. */
export interface PurchaseDraftRow {
  key: string;
  ingredientId: string;
  quantityText: string;
  unit: MeasureUnit;
  priceText: string;
  notes: string;
}

/** Formata quantidade numérica com vírgula para exibição em campos de texto. */
export function formatPurchaseQtyText(qty: number): string {
  return String(qty).replace('.', ',');
}

/** Monta uma linha inicial de compra preenchida com o último pacote do ingrediente, se existir. */
export function buildInitialPurchaseRow(ingredient: Ingredient | undefined, index: number): PurchaseDraftRow {
  return {
    key: `buy-${Date.now()}-${index}`,
    ingredientId: ingredient?.id ?? '',
    quantityText: ingredient ? formatPurchaseQtyText(ingredient.packageQuantity) : '1',
    unit: ingredient?.unit ?? 'kg',
    priceText: ingredient ? centsToInputString(ingredient.packagePriceCents) : '',
    notes: '',
  };
}

/** Calcula em tempo real o total em centavos, itens e receitas impactadas pelas linhas. */
export function computePurchaseLiveTotals(rows: PurchaseDraftRow[], recipeItems: RecipeItem[]) {
  let totalCents = 0;
  const touchedIds = new Set<string>();
  for (const row of rows) {
    if (row.ingredientId) touchedIds.add(row.ingredientId);
    const parsed = parseBRLToCents(row.priceText);
    if (parsed !== null) totalCents += parsed;
  }
  const affectedProducts = new Set<string>();
  for (const item of recipeItems) {
    if (touchedIds.has(item.ingredientId)) affectedProducts.add(item.productId);
  }
  return { totalCents, itemsCount: rows.length, affectedProductsCount: affectedProducts.size };
}

/** Valida os campos de texto das linhas e gera o payload de compra pronto para envio. */
export function buildPurchasePayload(
  rows: PurchaseDraftRow[],
  ingredientsById: Map<string, Ingredient>,
  purchaseDate: string,
  todayIso: string,
  supplierOrNotes: string
): { payload: IngredientPurchaseInput } | { error: string } {
  if (rows.length === 0) return { error: 'Adicione pelo menos um ingrediente na lista da compra.' };
  const items: IngredientPurchaseInput['items'] = [];
  for (let i = 0; i < rows.length; i += 1) {
    const row = rows[i];
    const ing = ingredientsById.get(row.ingredientId);
    if (!ing) return { error: `Item ${i + 1}: selecione um ingrediente.` };
    const qty = parsePositiveQuantity(row.quantityText);
    if (qty === null) return { error: `Informe uma quantidade válida para "${ing.name}".` };
    const priceCents = parseBRLToCents(row.priceText);
    if (priceCents === null) return { error: `Informe o valor pago para "${ing.name}".` };
    items.push({ ingredientId: ing.id, packageQuantity: qty, unit: row.unit, packagePriceCents: priceCents, notes: row.notes });
  }
  return { payload: { purchaseDate: purchaseDate || todayIso, supplierOrNotes, items } };
}

/** Formata a mensagem de resumo exibida após registrar uma compra múltipla. */
export function formatPurchaseCompletedMessage(result: {
  updatedIngredientsCount: number;
  affectedProductsCount: number;
  totalSpentCents: number;
}): string {
  const ingLabel = result.updatedIngredientsCount === 1
    ? '1 ingrediente atualizado'
    : `${result.updatedIngredientsCount} ingredientes atualizados`;
  const prodLabel = result.affectedProductsCount === 0
    ? ''
    : result.affectedProductsCount === 1
      ? ' e 1 receita recalculada'
      : ` e ${result.affectedProductsCount} receitas recalculadas`;
  return `Compra registrada (${formatBRL(result.totalSpentCents)}): ${ingLabel}${prodLabel}.`;
}
