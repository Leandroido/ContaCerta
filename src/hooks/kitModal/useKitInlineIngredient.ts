/**
 * Hook de cadastro rápido de ingrediente extra diretamente dentro do modal de kits.
 */
import type React from 'react';
import { useEffect, useState } from 'react';
import type { InlineIngredientDraft, KitIngredientDraftRow } from '@/src/types/kitModalForm';
import type { IngredientInput } from '@/src/types/ledger';
import { createEmptyKitInlineIngredientForm } from '@/src/utils/kitModalHelpers';
import { parseBRLToCents, parsePositiveQuantity } from '@/src/utils/ledger';

interface UseKitInlineIngredientOptions {
  open: boolean;
  editingKitId?: string;
  duplicateKitId?: string;
  todayIso: string;
  inlineIngForm: InlineIngredientDraft;
  setInlineIngForm: React.Dispatch<React.SetStateAction<InlineIngredientDraft>>;
  setShowInlineIngForm: React.Dispatch<React.SetStateAction<boolean>>;
  setIngredientRows: React.Dispatch<React.SetStateAction<KitIngredientDraftRow[]>>;
  setFormError: (error: string | null) => void;
  onCreateIngredient?: (input: IngredientInput) => Promise<string>;
}

/** Gerencia validação, estado de envio e inclusão automática de novo ingrediente no kit. */
export function useKitInlineIngredient({
  open,
  editingKitId,
  duplicateKitId,
  todayIso,
  inlineIngForm,
  setInlineIngForm,
  setShowInlineIngForm,
  setIngredientRows,
  setFormError,
  onCreateIngredient,
}: UseKitInlineIngredientOptions) {
  const [inlineIngError, setInlineIngError] = useState<string | null>(null);
  const [savingInlineIng, setSavingInlineIng] = useState(false);

  useEffect(() => {
    if (open) setInlineIngError(null);
  }, [open, editingKitId, duplicateKitId]);

  async function handleSaveInlineIngredient() {
    if (!onCreateIngredient) return;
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
      const createdId = await onCreateIngredient({
        name: inlineIngForm.name,
        unit: inlineIngForm.unit,
        packageQuantity: qty,
        packagePriceCents: priceCents,
        notes: inlineIngForm.notes,
        recordedDate: inlineIngForm.recordedDate || todayIso,
      });

      setFormError(null);
      setIngredientRows((prev) => [
        ...prev,
        {
          key: `kit-ing-${Date.now()}-${prev.length}`,
          ingredientId: createdId,
          quantityText: '1',
          unit: inlineIngForm.unit,
        },
      ]);
      setInlineIngForm(createEmptyKitInlineIngredientForm(todayIso));
      setShowInlineIngForm(false);
    } catch (err) {
      setInlineIngError(err instanceof Error ? err.message : 'Erro ao cadastrar ingrediente.');
    } finally {
      setSavingInlineIng(false);
    }
  }

  return {
    inlineIngError,
    setInlineIngError,
    savingInlineIng,
    handleSaveInlineIngredient,
  };
}
