/**
 * Executa envio do formulário de produto/receita, exclusão e alternâncias de status e visibilidade.
 */
import type React from 'react';
import { useRef, useState } from 'react';
import type { Ingredient, Product, ProductInput, RecipeItemInput } from '@/src/types/ledger';
import type { ProductFormState, RecipeDraftRow } from '@/src/types/productsCatalog';
import { parseBRLToCents, parsePositiveQuantity } from '@/src/utils/ledger';
import { parseRecipePayloadFromRows } from '@/src/utils/productsCatalogHelpers';

export function useProductActions(opts: {
  form: ProductFormState;
  recipeRows: RecipeDraftRow[];
  editingProduct: Product | null;
  ingredientsById: Map<string, Ingredient>;
  onSaveProductWithRecipe: (payload: {
    productId?: string;
    product: ProductInput;
    recipeItems: RecipeItemInput[];
    recipeYield: number;
    recipeNotes?: string;
    recipeCompleted?: boolean;
  }) => Promise<string>;
  onToggleActive: (product: Product) => Promise<void>;
  onToggleShowInSales: (product: Product) => Promise<void>;
  onDeleteProduct: (productId: string) => Promise<void>;
  onClearPersisted: () => void;
  setModalOpen: (open: boolean) => void;
  setFormError: (msg: string | null) => void;
  setActionError: (msg: string | null) => void;
  setConfirmDeleteId: (id: string | null) => void;
}) {
  const [submitting, setSubmitting] = useState(false);
  const isSubmittingRef = useRef(false);

  async function handleProductSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isSubmittingRef.current || submitting) return;
    opts.setFormError(null);

    const parsedCents = parseBRLToCents(opts.form.priceText);
    if (parsedCents === null) {
      opts.setFormError('Informe um preço de venda válido (ex.: 29,90).');
      return;
    }

    let manualCostCents: number | undefined;
    if (opts.recipeRows.length === 0 && opts.form.manualCostText.trim()) {
      const parsedManual = parseBRLToCents(opts.form.manualCostText);
      if (parsedManual === null) {
        opts.setFormError('Informe um custo unitário manual válido (ex.: 12,50) ou deixe em branco.');
        return;
      }
      manualCostCents = parsedManual;
    }

    const yieldQty = opts.recipeRows.length > 0 ? parsePositiveQuantity(opts.form.recipeYieldText) : 1;
    if (yieldQty === null) {
      opts.setFormError('Informe um rendimento da receita válido (maior que zero).');
      return;
    }

    const parsedRecipe = parseRecipePayloadFromRows(opts.recipeRows, opts.ingredientsById, ' da receita');
    if (parsedRecipe.ok === false) {
      opts.setFormError(parsedRecipe.error);
      return;
    }

    const recipePayload = parsedRecipe.lines;
    const trimmedNotes = opts.form.recipeNotes.trim();
    const isCompleted = recipePayload.length > 0 ? opts.form.recipeCompleted : false;
    const productPayload: ProductInput = {
      name: opts.form.name, sku: opts.form.sku, category: opts.form.category || 'Geral', unit: opts.form.unit || 'un',
      unitPriceCents: parsedCents, active: opts.form.active, showInSales: opts.form.showInSales,
      costPriceCents: recipePayload.length === 0 ? manualCostCents : undefined,
      recipeNotes: trimmedNotes || undefined, recipeCompleted: recipePayload.length > 0 ? isCompleted : undefined,
    };

    isSubmittingRef.current = true;
    setSubmitting(true);
    try {
      await opts.onSaveProductWithRecipe({
        productId: opts.editingProduct?.id, product: productPayload, recipeItems: recipePayload,
        recipeYield: yieldQty, recipeNotes: trimmedNotes || undefined,
        recipeCompleted: recipePayload.length > 0 ? isCompleted : undefined,
      });
      opts.onClearPersisted();
      opts.setModalOpen(false);
    } catch (err) {
      opts.setFormError(err instanceof Error ? err.message : 'Erro ao salvar produto.');
    } finally {
      isSubmittingRef.current = false;
      setSubmitting(false);
    }
  }

  async function handleDeleteProduct(productId: string) {
    opts.setActionError(null);
    try { await opts.onDeleteProduct(productId); }
    catch (err) { opts.setActionError(err instanceof Error ? err.message : 'Erro ao excluir produto.'); }
    finally { opts.setConfirmDeleteId(null); }
  }

  async function handleToggleActive(product: Product) {
    opts.setActionError(null);
    try { await opts.onToggleActive(product); }
    catch (err) { opts.setActionError(err instanceof Error ? err.message : 'Erro ao atualizar status do produto.'); }
  }

  async function handleToggleShowInSales(product: Product) {
    opts.setActionError(null);
    try { await opts.onToggleShowInSales(product); }
    catch (err) { opts.setActionError(err instanceof Error ? err.message : 'Erro ao atualizar exibição em Nova Venda.'); }
  }

  return { submitting, handleProductSubmit, handleDeleteProduct, handleToggleActive, handleToggleShowInSales };
}
