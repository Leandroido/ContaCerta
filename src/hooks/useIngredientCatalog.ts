import React, { useMemo, useState } from 'react';
import { useIngredientQuickHistory } from '@/src/hooks/useIngredientQuickHistory';
import { parseBRLToCents, parsePositiveQuantity } from '@/src/utils/ledger';
import {
  buildIngredientFormFromItem,
  buildRecipeCountByIngredientId,
  createEmptyIngredientForm,
  filterIngredientsByQuery,
  groupHistoryByIngredientId,
  parseIngredientFormPayload,
  type IngredientFormState,
} from '@/src/utils/ingredients/ingredientCatalogHelpers';
import type { Ingredient, IngredientInput, IngredientPriceHistoryEntry, RecipeItem } from '@/src/types/ledger';

export { createEmptyIngredientForm, type IngredientFormState } from '@/src/utils/ingredients/ingredientCatalogHelpers';

interface UseIngredientCatalogOptions {
  todayIso: string;
  ingredients: Ingredient[];
  ingredientPriceHistory: IngredientPriceHistoryEntry[];
  recipeItems: RecipeItem[];
  onLoadIngredientHistory?: (ingredientId: string) => Promise<void>;
  onCreateIngredient: (input: IngredientInput) => Promise<string>;
  onUpdateIngredient: (ingredientId: string, input: IngredientInput, options?: { forceLogHistory?: boolean }) => Promise<void>;
  onDeleteIngredient: (ingredientId: string) => Promise<void>;
  onClearPersisted: () => void;
}

/**
 * Gerencia estado de busca, cadastro, compra e histórico de preços de ingredientes.
 */
export function useIngredientCatalog({
  todayIso, ingredients, ingredientPriceHistory, recipeItems,
  onLoadIngredientHistory, onCreateIngredient, onUpdateIngredient, onDeleteIngredient, onClearPersisted,
}: UseIngredientCatalogOptions) {
  const [ingSearch, setIngSearch] = useState('');
  const [ingModalOpen, setIngModalOpen] = useState(false);
  const [editingIngredient, setEditingIngredient] = useState<Ingredient | null>(null);
  const [ingForm, setIngForm] = useState<IngredientFormState>(() => createEmptyIngredientForm(todayIso));
  const [forceLogHistory, setForceLogHistory] = useState(true);
  const [ingSubmitting, setIngSubmitting] = useState(false);
  const [ingFormError, setIngFormError] = useState<string | null>(null);
  const [confirmDeleteIngId, setConfirmDeleteIngId] = useState<string | null>(null);
  const [ingActionError, setIngActionError] = useState<string | null>(null);
  const [purchaseModalOpen, setPurchaseModalOpen] = useState(false);
  const [purchaseSuccessMessage, setPurchaseSuccessMessage] = useState<string | null>(null);

  const ingredientsById = useMemo(() => new Map(ingredients.map((ing) => [ing.id, ing])), [ingredients]);
  const recipeCountByIngredientId = useMemo(() => buildRecipeCountByIngredientId(recipeItems), [recipeItems]);
  const historyByIngredientId = useMemo(() => groupHistoryByIngredientId(ingredientPriceHistory), [ingredientPriceHistory]);
  const filteredIngredients = useMemo(() => filterIngredientsByQuery(ingredients, ingSearch), [ingredients, ingSearch]);

  const history = useIngredientQuickHistory({
    todayIso, ingredientsById, historyByIngredientId,
    onLoadIngredientHistory, onUpdateIngredient, onClearPersisted,
  });

  function openCreateIngredientModal() {
    setEditingIngredient(null);
    setIngForm(createEmptyIngredientForm(todayIso));
    setForceLogHistory(false);
    setIngFormError(null);
    setIngModalOpen(true);
  }

  function openEditIngredientModal(ing: Ingredient) {
    setEditingIngredient(ing);
    setIngForm(buildIngredientFormFromItem(ing, todayIso));
    setForceLogHistory(true);
    setIngFormError(null);
    setIngModalOpen(true);
  }

  async function handleIngredientSubmit(e: React.FormEvent) {
    e.preventDefault();
    setIngFormError(null);
    const parsed = parseIngredientFormPayload(ingForm, todayIso);
    if ('error' in parsed) { setIngFormError(parsed.error); return; }

    setIngSubmitting(true);
    try {
      if (editingIngredient) await onUpdateIngredient(editingIngredient.id, parsed.payload, { forceLogHistory });
      else await onCreateIngredient(parsed.payload);
      onClearPersisted();
      setIngModalOpen(false);
    } catch (err) {
      setIngFormError(err instanceof Error ? err.message : 'Erro ao salvar ingrediente.');
    } finally {
      setIngSubmitting(false);
    }
  }

  async function handleDeleteIngredient(ingredientId: string) {
    setIngActionError(null);
    try { await onDeleteIngredient(ingredientId); }
    catch (err) { setIngActionError(err instanceof Error ? err.message : 'Erro ao excluir ingrediente.'); }
    finally { setConfirmDeleteIngId(null); }
  }

  const ingPreviewQty = parsePositiveQuantity(ingForm.packageQuantityText);
  const ingPreviewPrice = parseBRLToCents(ingForm.packagePriceText);

  return {
    ingSearch, setIngSearch, ingModalOpen, setIngModalOpen, editingIngredient, setEditingIngredient,
    ingForm, setIngForm, forceLogHistory, setForceLogHistory, ingSubmitting, ingFormError,
    confirmDeleteIngId, setConfirmDeleteIngId, ingActionError, setIngActionError,
    purchaseModalOpen, setPurchaseModalOpen, purchaseSuccessMessage, setPurchaseSuccessMessage,
    ...history, ingredientsById, recipeCountByIngredientId, historyByIngredientId, filteredIngredients,
    ingPreviewQty, ingPreviewPrice, openCreateIngredientModal, openEditIngredientModal,
    handleIngredientSubmit, handleDeleteIngredient,
  };
}
