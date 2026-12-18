/**
 * Gerencia edição das linhas da receita (ficha técnica) e validação para conclusão da receita.
 */
import type React from 'react';
import type { CustomUnit, Ingredient, RecipeCostSummary } from '@/src/types/ledger';
import type { ProductFormState, RecipeDraftRow } from '@/src/types/productsCatalog';
import { getCompatibleUnits, parsePositiveQuantity, validateRecipeLines } from '@/src/utils/ledger';
import { parseRecipePayloadFromRows } from '@/src/utils/productsCatalogHelpers';

export function useProductRecipeEditor(opts: {
  ingredients: Ingredient[];
  ingredientsById: Map<string, Ingredient>;
  customUnits: CustomUnit[];
  form: ProductFormState;
  setForm: React.Dispatch<React.SetStateAction<ProductFormState>>;
  recipeRows: RecipeDraftRow[];
  setRecipeRows: React.Dispatch<React.SetStateAction<RecipeDraftRow[]>>;
  liveRecipeSummary: RecipeCostSummary | null;
  setRecipeActionError: (msg: string | null) => void;
}) {
  function addRecipeRow(ingredientOverride?: Ingredient) {
    const targetIng = ingredientOverride ?? opts.ingredients[0];
    if (!targetIng) return;
    opts.setRecipeActionError(null);
    opts.setForm((f) => (f.recipeCompleted ? { ...f, recipeCompleted: false } : f));
    opts.setRecipeRows((prev) => [
      ...prev,
      { key: `rec-${Date.now()}-${prev.length}`, ingredientId: targetIng.id, quantityText: '1', unit: targetIng.unit },
    ]);
  }

  function removeRecipeRow(key: string) {
    opts.setRecipeActionError(null);
    opts.setRecipeRows((prev) => {
      const next = prev.filter((r) => r.key !== key);
      if (next.length === 0) {
        opts.setForm((f) => (f.recipeCompleted ? { ...f, recipeCompleted: false } : f));
      }
      return next;
    });
  }

  function handleChangeRecipeIngredient(key: string, nextIngredientId: string) {
    const ing = opts.ingredientsById.get(nextIngredientId);
    opts.setRecipeActionError(null);
    opts.setRecipeRows((prev) =>
      prev.map((row) => {
        if (row.key !== key) return row;
        if (!ing) return { ...row, ingredientId: nextIngredientId };
        const compatible = getCompatibleUnits(ing.unit, opts.customUnits);
        return { ...row, ingredientId: nextIngredientId, unit: compatible.includes(row.unit) ? row.unit : ing.unit };
      })
    );
  }

  function handleConcludeRecipe() {
    opts.setRecipeActionError(null);
    if (opts.recipeRows.length === 0) {
      opts.setRecipeActionError('Adicione pelo menos um ingrediente antes de concluir a receita.');
      return;
    }
    const yieldQty = parsePositiveQuantity(opts.form.recipeYieldText);
    if (yieldQty === null) {
      opts.setRecipeActionError('Informe um rendimento da receita válido (maior que zero) antes de concluir.');
      return;
    }
    const parsed = parseRecipePayloadFromRows(opts.recipeRows, opts.ingredientsById, ' antes de concluir a receita');
    if (parsed.ok === false) {
      opts.setRecipeActionError(parsed.error);
      return;
    }
    const validation = validateRecipeLines(parsed.lines, opts.ingredientsById, yieldQty, opts.customUnits);
    if (!validation.valid) {
      opts.setRecipeActionError(validation.errors[0]);
      return;
    }
    if (opts.liveRecipeSummary?.hasIncompatibleUnits) {
      opts.setRecipeActionError('Corrija as unidades incompatíveis antes de concluir a receita.');
      return;
    }
    opts.setForm((f) => ({ ...f, recipeCompleted: true }));
  }

  return { addRecipeRow, removeRecipeRow, handleChangeRecipeIngredient, handleConcludeRecipe };
}
