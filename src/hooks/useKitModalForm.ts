/**
 * Hook orquestrador do formulário de criação, edição, duplicação e conversão de kits.
 */
import type React from 'react';
import { useMemo } from 'react';
import { useKitDerivedSummary } from '@/src/hooks/kitModal/useKitDerivedSummary';
import { useKitFormState } from '@/src/hooks/kitModal/useKitFormState';
import { useKitInlineIngredient } from '@/src/hooks/kitModal/useKitInlineIngredient';
import { useKitLineActions } from '@/src/hooks/kitModal/useKitLineActions';
import type { UseKitModalFormOptions } from '@/src/types/kitModalForm';
import { validateAndBuildKitPayload } from '@/src/utils/kitModalValidation';
import { getTodayISODate } from '@/src/utils/ledger';

export type { KitDraftRow, KitIngredientDraftRow } from '@/src/types/kitModalForm';

/** Gerencia estado, detecção de ciclos, custo de ingredientes extras e envio do modal de kits. */
export function useKitModalForm(options: UseKitModalFormOptions) {
  const {
    open, onClose, products, categories = [], customUnits, ingredients,
    recipeItems, kitItems, editingKit, duplicateFromKit = null, onCreateIngredient, onSaveKit,
  } = options;
  const isConvertingProduct = Boolean(editingKit && !editingKit.isKit);
  const isDuplicatingKit = Boolean(!editingKit && duplicateFromKit);
  const todayIso = useMemo(() => getTodayISODate(), []);

  const state = useKitFormState({
    open, onClose, todayIso, products, kitItems, recipeItems, editingKit, duplicateFromKit,
  });

  const derived = useKitDerivedSummary({
    products, categories, customUnits, ingredients, editingKit,
    productQuery: state.productQuery, priceText: state.priceText,
    pricingMode: state.pricingMode, rows: state.rows, ingredientRows: state.ingredientRows,
  });

  const inlineIng = useKitInlineIngredient({
    open, editingKitId: editingKit?.id, duplicateKitId: duplicateFromKit?.id, todayIso,
    inlineIngForm: state.inlineIngForm, setInlineIngForm: state.setInlineIngForm,
    setShowInlineIngForm: state.setShowInlineIngForm, setIngredientRows: state.setIngredientRows,
    setFormError: state.setFormError, onCreateIngredient,
  });

  const lineActions = useKitLineActions({
    editingKit, kitItems, ingredients, ingredientsById: derived.ingredientsById, customUnits,
    selectedProductIds: derived.selectedProductIds, setRows: state.setRows,
    setIngredientRows: state.setIngredientRows, setFormError: state.setFormError,
  });

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (state.isSubmittingRef.current || state.submitting) return;
    state.setFormError(null);

    const validation = validateAndBuildKitPayload({
      name: state.name, priceText: state.priceText, rows: state.rows,
      ingredientRows: state.ingredientRows, productsById: derived.productsById,
      ingredientsById: derived.ingredientsById, editingKitId: editingKit?.id,
      kitItems, customUnits, hasIncompatibleIngredientUnits: derived.liveSummary.hasIncompatibleIngredientUnits,
    });
    if (!validation.ok) {
      state.setFormError(validation.error);
      return;
    }

    state.isSubmittingRef.current = true;
    state.setSubmitting(true);
    try {
      await onSaveKit({
        productId: editingKit?.id, name: state.name.trim(), sku: state.sku.trim(),
        category: state.category.trim() || 'Kits', unit: state.unit || 'kit',
        unitPriceCents: validation.unitPriceCents, active: state.active, showInSales: state.showInSales,
        pricingMode: state.pricingMode, items: validation.items, ingredientItems: validation.ingredientItems,
      });
      state.clearPersisted();
      onClose();
    } catch (err) {
      state.setFormError(err instanceof Error ? err.message : 'Erro ao salvar kit de produtos.');
    } finally {
      state.isSubmittingRef.current = false;
      state.setSubmitting(false);
    }
  }

  return {
    isConvertingProduct, isDuplicatingKit,
    ...state, ...inlineIng, ...derived, ...lineActions, handleSubmit,
  };
}
