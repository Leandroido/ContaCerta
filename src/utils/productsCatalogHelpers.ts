/**
 * Funções puras auxiliares de conversão de formulários e validação de linhas de receita do catálogo de produtos.
 */
import type { ConvertKitToProductDraft } from '@/src/components/KitModal';
import type { Ingredient, Product, RecipeItem, RecipeItemInput } from '@/src/types/ledger';
import type { ProductFormState, RecipeDraftRow } from '@/src/types/productsCatalog';
import { centsToInputString, parsePositiveQuantity } from '@/src/utils/ledger';

export const EMPTY_PRODUCT_FORM: ProductFormState = {
  name: '',
  sku: '',
  category: 'Geral',
  unit: 'un',
  priceText: '',
  manualCostText: '',
  recipeYieldText: '1',
  recipeNotes: '',
  recipeCompleted: false,
  active: true,
  showInSales: true,
};

/** Formata quantidade numérica com vírgula decimal para exibição em inputs PT-BR. */
export function formatProductQtyText(qty: number): string {
  return String(qty).replace('.', ',');
}

/** Constrói o estado inicial do formulário de produto a partir de um produto existente. */
export function buildProductFormFromProduct(
  product: Product,
  existingRecipe: RecipeItem[],
  overrideName?: string
): ProductFormState {
  return {
    name: overrideName ?? product.name,
    sku: product.sku,
    category: product.category,
    unit: product.unit,
    priceText: centsToInputString(product.unitPriceCents),
    manualCostText:
      existingRecipe.length === 0 && product.costPriceCents !== undefined
        ? centsToInputString(product.costPriceCents)
        : '',
    recipeYieldText: product.recipeYield ? formatProductQtyText(product.recipeYield) : '1',
    recipeNotes: product.recipeNotes ?? '',
    recipeCompleted: Boolean(product.recipeCompleted && existingRecipe.length > 0),
    active: product.active,
    showInSales: product.showInSales !== false,
  };
}

/** Converte linhas de receita salvas em rascunho editável do formulário. */
export function buildRecipeRowsFromExisting(existingRecipe: RecipeItem[], prefix: string): RecipeDraftRow[] {
  return existingRecipe.map((r, idx) => ({
    key: `${prefix}-${r.id}-${idx}-${Date.now()}`,
    ingredientId: r.ingredientId,
    quantityText: formatProductQtyText(r.quantity),
    unit: r.unit,
  }));
}

/** Converte um rascunho vindo da conversão de kit para o formulário de produto simples/receita. */
export function buildProductFormFromKitDraft(draft: ConvertKitToProductDraft): ProductFormState {
  return {
    name: draft.name, sku: draft.sku, category: draft.category, unit: draft.unit || 'un',
    priceText: draft.priceText, manualCostText: '', recipeYieldText: '1', recipeNotes: '',
    recipeCompleted: false, active: draft.active, showInSales: draft.showInSales,
  };
}

/** Converte e valida linhas de rascunho de receita antes de concluir ou salvar o produto. */
export function parseRecipePayloadFromRows(
  recipeRows: RecipeDraftRow[],
  ingredientsById: Map<string, Ingredient>,
  suffix: string = ''
): { ok: true; lines: RecipeItemInput[] } | { ok: false; error: string } {
  const lines: RecipeItemInput[] = [];
  for (const row of recipeRows) {
    if (!row.ingredientId) {
      return { ok: false, error: `Selecione um ingrediente em todas as linhas${suffix}.` };
    }
    const qty = parsePositiveQuantity(row.quantityText);
    if (qty === null) {
      const ing = ingredientsById.get(row.ingredientId);
      return { ok: false, error: `Informe uma quantidade válida para "${ing?.name ?? 'ingrediente'}"${suffix}.` };
    }
    lines.push({ ingredientId: row.ingredientId, quantity: qty, unit: row.unit });
  }
  return { ok: true, lines };
}
