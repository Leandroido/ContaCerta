import React, { useCallback, useMemo, useState } from 'react';
import { usePersistOnHide } from '@/src/hooks/usePersistOnHide';
import { useInlineIngredientDraft } from '@/src/hooks/useInlineIngredientDraft';
import { validateBulkIngredientPurchase, type IngredientPurchaseInput } from '@/src/utils/ingredientAnalytics';
import { centsToInputString, getTodayISODate, MEASURE_UNITS, mergeUnitOptions } from '@/src/utils/ledger';
import {
  buildInitialPurchaseRow,
  buildPurchasePayload,
  computePurchaseLiveTotals,
  formatPurchaseCompletedMessage,
  formatPurchaseQtyText,
  type PurchaseDraftRow,
} from '@/src/utils/ingredients/purchaseDraftHelpers';
import type { CustomUnit, Ingredient, IngredientInput, RecipeItem } from '@/src/types/ledger';

export type { PurchaseDraftRow } from '@/src/utils/ingredients/purchaseDraftHelpers';

interface UseIngredientPurchaseFormOptions {
  ingredients: Ingredient[];
  customUnits: CustomUnit[];
  recipeItems: RecipeItem[];
  onClose: () => void;
  onCreateIngredient: (input: IngredientInput) => Promise<string>;
  onRegisterPurchase: (input: IngredientPurchaseInput) => Promise<{ updatedIngredientsCount: number; affectedProductsCount: number; totalSpentCents: number }>;
  onPurchaseCompleted: (summaryMessage: string) => void;
}

/**
 * Gerencia linhas de compra múltipla de insumos, cadastro inline, persistência em segundo plano e envio.
 */
export function useIngredientPurchaseForm({
  ingredients, customUnits, recipeItems, onClose, onCreateIngredient, onRegisterPurchase, onPurchaseCompleted,
}: UseIngredientPurchaseFormOptions) {
  const todayIso = getTodayISODate();
  const [purchaseDate, setPurchaseDate] = useState<string>(todayIso);
  const [supplierOrNotes, setSupplierOrNotes] = useState<string>('');
  const [rows, setRows] = useState<PurchaseDraftRow[]>(() =>
    ingredients.length > 0 ? [buildInitialPurchaseRow(ingredients[0], 0)] : []
  );
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const inline = useInlineIngredientDraft({
    initialOpen: ingredients.length === 0, purchaseDate, todayIso, supplierOrNotes,
    onCreateIngredient, onCreatedRow: (row) => setRows((prev) => [...prev, row]),
  });

  const persistedPurchaseState = useMemo(() => ({
    purchaseDate, supplierOrNotes, rows,
    showNewIng: inline.showNewIng, newIngName: inline.newIngName,
    newIngQtyText: inline.newIngQtyText, newIngUnit: inline.newIngUnit, newIngPriceText: inline.newIngPriceText,
  }), [purchaseDate, supplierOrNotes, rows, inline.showNewIng, inline.newIngName, inline.newIngQtyText, inline.newIngUnit, inline.newIngPriceText]);

  const restorePurchaseState = useCallback((saved: typeof persistedPurchaseState) => {
    if (!saved || typeof saved !== 'object') return;
    if (typeof saved.purchaseDate === 'string') setPurchaseDate(saved.purchaseDate);
    if (typeof saved.supplierOrNotes === 'string') setSupplierOrNotes(saved.supplierOrNotes);
    if (Array.isArray(saved.rows)) setRows(saved.rows);
    inline.restoreInlineState(saved);
  }, [inline.restoreInlineState]);

  const { clearPersisted } = usePersistOnHide('contacerta:form:ingredient_purchase', persistedPurchaseState, restorePurchaseState);
  const handleClose = () => { clearPersisted(); onClose(); };

  const measureUnitOptions = useMemo(() => mergeUnitOptions(MEASURE_UNITS, customUnits), [customUnits]);
  const ingredientsById = useMemo(() => new Map(ingredients.map((ing) => [ing.id, ing])), [ingredients]);
  const selectedIds = useMemo(() => new Set(rows.map((r) => r.ingredientId).filter(Boolean)), [rows]);
  const liveTotals = useMemo(() => computePurchaseLiveTotals(rows, recipeItems), [rows, recipeItems]);

  const handleAddRow = () => {
    const nextIng = ingredients.find((ing) => !selectedIds.has(ing.id)) ?? ingredients[0];
    setRows((prev) => [...prev, buildInitialPurchaseRow(nextIng, prev.length)]);
    setError(null);
  };
  const handleRemoveRow = (key: string) => setRows((prev) => prev.filter((r) => r.key !== key));
  const handleChangeIngredient = (key: string, nextId: string) => {
    const ing = ingredientsById.get(nextId);
    setRows((prev) => prev.map((row) => (
      row.key !== key ? row : !ing ? { ...row, ingredientId: nextId } : {
        ...row, ingredientId: ing.id, unit: ing.unit,
        quantityText: formatPurchaseQtyText(ing.packageQuantity), priceText: centsToInputString(ing.packagePriceCents),
      }
    )));
  };

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const built = buildPurchasePayload(rows, ingredientsById, purchaseDate, todayIso, supplierOrNotes);
    if ('error' in built) { setError(built.error); return; }
    const check = validateBulkIngredientPurchase(built.payload, ingredientsById, recipeItems, customUnits);
    if (!check.valid) { setError(check.errors[0]); return; }

    setSubmitting(true);
    try {
      const result = await onRegisterPurchase(built.payload);
      onPurchaseCompleted(formatPurchaseCompletedMessage(result));
      clearPersisted();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao registrar entrada de compra.');
    } finally {
      setSubmitting(false);
    }
  }

  return {
    purchaseDate, setPurchaseDate, supplierOrNotes, setSupplierOrNotes,
    rows, setRows, error, submitting, ...inline,
    measureUnitOptions, ingredientsById, selectedIds, liveTotals,
    handleAddRow, handleRemoveRow, handleChangeIngredient, handleSubmit, handleClose,
  };
}
