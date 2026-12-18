/**
 * Gerencia o formulário inline de cadastro rápido de ingrediente dentro do modal de produto.
 */
import type React from 'react';
import { useState } from 'react';
import {
  createEmptyIngredientForm,
  type IngredientFormState,
} from '@/src/hooks/useIngredientCatalog';
import type { IngredientInput } from '@/src/types/ledger';
import type { ProductFormState, RecipeDraftRow } from '@/src/types/productsCatalog';
import { parseBRLToCents, parsePositiveQuantity } from '@/src/utils/ledger';

export function useInlineIngredientForm(opts: {
  todayIso: string;
  onCreateIngredient: (input: IngredientInput) => Promise<string>;
  setForm: React.Dispatch<React.SetStateAction<ProductFormState>>;
  setRecipeRows: React.Dispatch<React.SetStateAction<RecipeDraftRow[]>>;
  setRecipeActionError: (msg: string | null) => void;
}) {
  const [showInlineIngForm, setShowInlineIngForm] = useState(false);
  const [inlineIngForm, setInlineIngForm] = useState<IngredientFormState>(() =>
    createEmptyIngredientForm(opts.todayIso)
  );
  const [inlineIngError, setInlineIngError] = useState<string | null>(null);
  const [savingInlineIng, setSavingInlineIng] = useState(false);

  async function handleSaveInlineIngredient() {
    setInlineIngError(null);
    const qty = parsePositiveQuantity(inlineIngForm.packageQuantityText);
    if (qty === null) {
      setInlineIngError('Informe uma quantidade de embalagem válida (maior que zero).');
      return;
    }
    const priceCents = parseBRLToCents(inlineIngForm.packagePriceText);
    if (priceCents === null) {
      setInlineIngError('Informe um preço válido (ex.: 18,90).');
      return;
    }

    setSavingInlineIng(true);
    try {
      const createdId = await opts.onCreateIngredient({
        name: inlineIngForm.name,
        unit: inlineIngForm.unit,
        packageQuantity: qty,
        packagePriceCents: priceCents,
        notes: inlineIngForm.notes,
        recordedDate: inlineIngForm.recordedDate || opts.todayIso,
      });

      opts.setRecipeActionError(null);
      opts.setForm((f) => (f.recipeCompleted ? { ...f, recipeCompleted: false } : f));
      opts.setRecipeRows((prev) => [
        ...prev,
        {
          key: `rec-${Date.now()}-${prev.length}`,
          ingredientId: createdId,
          quantityText: '1',
          unit: inlineIngForm.unit,
        },
      ]);
      setInlineIngForm(createEmptyIngredientForm(opts.todayIso));
      setShowInlineIngForm(false);
    } catch (err) {
      setInlineIngError(err instanceof Error ? err.message : 'Erro ao cadastrar ingrediente.');
    } finally {
      setSavingInlineIng(false);
    }
  }

  return {
    showInlineIngForm,
    setShowInlineIngForm,
    inlineIngForm,
    setInlineIngForm,
    inlineIngError,
    setInlineIngError,
    savingInlineIng,
    handleSaveInlineIngredient,
  };
}
