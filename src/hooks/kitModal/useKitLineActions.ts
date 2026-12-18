/**
 * Hook com ações de manipulação das linhas de produtos e insumos extras do kit.
 */
import type React from 'react';
import type { KitDraftRow, KitIngredientDraftRow } from '@/src/types/kitModalForm';
import type { CustomUnit, Ingredient, KitItem, Product } from '@/src/types/ledger';
import { getCompatibleUnits, wouldCreateKitCycle } from '@/src/utils/ledger';

interface UseKitLineActionsOptions {
  editingKit: Product | null;
  kitItems: KitItem[];
  ingredients: Ingredient[];
  ingredientsById: Map<string, Ingredient>;
  customUnits: CustomUnit[];
  selectedProductIds: Set<string>;
  setRows: React.Dispatch<React.SetStateAction<KitDraftRow[]>>;
  setIngredientRows: React.Dispatch<React.SetStateAction<KitIngredientDraftRow[]>>;
  setFormError: (error: string | null) => void;
}

/** Fornece inclusão, remoção, prevenção de ciclos e troca de ingrediente com ajuste de unidade. */
export function useKitLineActions({
  editingKit,
  kitItems,
  ingredients,
  ingredientsById,
  customUnits,
  selectedProductIds,
  setRows,
  setIngredientRows,
  setFormError,
}: UseKitLineActionsOptions) {
  function addComponentProduct(componentId: string) {
    setFormError(null);
    if (selectedProductIds.has(componentId)) return;
    if (editingKit && wouldCreateKitCycle(editingKit.id, componentId, kitItems)) {
      setFormError('Este kit criaria uma referência circular com o item atual.');
      return;
    }
    setRows((prev) => [
      ...prev,
      {
        key: `kit-line-${Date.now()}-${prev.length}`,
        componentProductId: componentId,
        quantityText: '1',
      },
    ]);
  }

  function removeRow(key: string) {
    setFormError(null);
    setRows((prev) => prev.filter((r) => r.key !== key));
  }

  function addIngredientRow(ingredientOverride?: Ingredient) {
    const targetIng = ingredientOverride ?? ingredients[0];
    if (!targetIng) return;
    setFormError(null);
    setIngredientRows((prev) => [
      ...prev,
      {
        key: `kit-ing-${Date.now()}-${prev.length}`,
        ingredientId: targetIng.id,
        quantityText: '1',
        unit: targetIng.unit,
      },
    ]);
  }

  function removeIngredientRow(key: string) {
    setFormError(null);
    setIngredientRows((prev) => prev.filter((r) => r.key !== key));
  }

  function handleChangeKitIngredient(key: string, nextIngredientId: string) {
    const ing = ingredientsById.get(nextIngredientId);
    setFormError(null);
    setIngredientRows((prev) =>
      prev.map((row) => {
        if (row.key !== key) return row;
        if (!ing) return { ...row, ingredientId: nextIngredientId };
        const compatible = getCompatibleUnits(ing.unit, customUnits);
        const nextUnit = compatible.includes(row.unit) ? row.unit : ing.unit;
        return { ...row, ingredientId: nextIngredientId, unit: nextUnit };
      })
    );
  }

  return {
    addComponentProduct,
    removeRow,
    addIngredientRow,
    removeIngredientRow,
    handleChangeKitIngredient,
  };
}
