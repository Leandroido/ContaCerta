import React, { useCallback, useMemo, useState } from 'react';
import { usePersistOnHide } from '@/src/hooks/usePersistOnHide';
import {
  validateBulkIngredientPurchase,
  type IngredientPurchaseInput,
} from '@/src/utils/ingredientAnalytics';
import {
  centsToInputString,
  formatBRL,
  getTodayISODate,
  MEASURE_UNITS,
  mergeUnitOptions,
  parseBRLToCents,
  parsePositiveQuantity,
} from '@/src/utils/ledger';
import type {
  CustomUnit,
  Ingredient,
  IngredientInput,
  MeasureUnit,
  RecipeItem,
} from '@/src/types/ledger';

export interface PurchaseDraftRow {
  key: string;
  ingredientId: string;
  quantityText: string;
  unit: MeasureUnit;
  priceText: string;
  notes: string;
}

function formatQtyText(qty: number): string {
  return String(qty).replace('.', ',');
}

function buildInitialRow(ingredient: Ingredient | undefined, index: number): PurchaseDraftRow {
  return {
    key: `buy-${Date.now()}-${index}`,
    ingredientId: ingredient?.id ?? '',
    quantityText: ingredient ? formatQtyText(ingredient.packageQuantity) : '1',
    unit: ingredient?.unit ?? 'kg',
    priceText: ingredient ? centsToInputString(ingredient.packagePriceCents) : '',
    notes: '',
  };
}

interface UseIngredientPurchaseFormOptions {
  ingredients: Ingredient[];
  customUnits: CustomUnit[];
  recipeItems: RecipeItem[];
  onClose: () => void;
  onCreateIngredient: (input: IngredientInput) => Promise<string>;
  onRegisterPurchase: (input: IngredientPurchaseInput) => Promise<{
    updatedIngredientsCount: number;
    affectedProductsCount: number;
    totalSpentCents: number;
  }>;
  onPurchaseCompleted: (summaryMessage: string) => void;
}

/**
 * Gerencia linhas de compra múltipla de insumos, cadastro inline e validação antes do envio.
 */
export function useIngredientPurchaseForm({
  ingredients,
  customUnits,
  recipeItems,
  onClose,
  onCreateIngredient,
  onRegisterPurchase,
  onPurchaseCompleted,
}: UseIngredientPurchaseFormOptions) {
  const todayIso = getTodayISODate();
  const [purchaseDate, setPurchaseDate] = useState<string>(todayIso);
  const [supplierOrNotes, setSupplierOrNotes] = useState<string>('');
  const [rows, setRows] = useState<PurchaseDraftRow[]>(() =>
    ingredients.length > 0 ? [buildInitialRow(ingredients[0], 0)] : []
  );
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [showNewIng, setShowNewIng] = useState<boolean>(ingredients.length === 0);
  const [newIngName, setNewIngName] = useState('');
  const [newIngQtyText, setNewIngQtyText] = useState('1');
  const [newIngUnit, setNewIngUnit] = useState<MeasureUnit>('kg');
  const [newIngPriceText, setNewIngPriceText] = useState('');
  const [newIngError, setNewIngError] = useState<string | null>(null);
  const [savingNewIng, setSavingNewIng] = useState(false);

  const persistedPurchaseState = useMemo(
    () => ({
      purchaseDate,
      supplierOrNotes,
      rows,
      showNewIng,
      newIngName,
      newIngQtyText,
      newIngUnit,
      newIngPriceText,
    }),
    [purchaseDate, supplierOrNotes, rows, showNewIng, newIngName, newIngQtyText, newIngUnit, newIngPriceText]
  );

  const restorePurchaseState = useCallback((saved: typeof persistedPurchaseState) => {
    if (!saved || typeof saved !== 'object') return;
    if (typeof saved.purchaseDate === 'string') setPurchaseDate(saved.purchaseDate);
    if (typeof saved.supplierOrNotes === 'string') setSupplierOrNotes(saved.supplierOrNotes);
    if (Array.isArray(saved.rows)) setRows(saved.rows);
    if (typeof saved.showNewIng === 'boolean') setShowNewIng(saved.showNewIng);
    if (typeof saved.newIngName === 'string') setNewIngName(saved.newIngName);
    if (typeof saved.newIngQtyText === 'string') setNewIngQtyText(saved.newIngQtyText);
    if (typeof saved.newIngUnit === 'string') setNewIngUnit(saved.newIngUnit);
    if (typeof saved.newIngPriceText === 'string') setNewIngPriceText(saved.newIngPriceText);
  }, []);

  const { clearPersisted } = usePersistOnHide(
    'contacerta:form:ingredient_purchase',
    persistedPurchaseState,
    restorePurchaseState
  );

  function handleClose() {
    clearPersisted();
    onClose();
  }

  const measureUnitOptions = useMemo(
    () => mergeUnitOptions(MEASURE_UNITS, customUnits),
    [customUnits]
  );

  const ingredientsById = useMemo(() => {
    const map = new Map<string, Ingredient>();
    for (const ing of ingredients) {
      map.set(ing.id, ing);
    }
    return map;
  }, [ingredients]);

  const selectedIds = useMemo(() => new Set(rows.map((r) => r.ingredientId).filter(Boolean)), [rows]);

  const liveTotals = useMemo(() => {
    let totalCents = 0;
    const touchedIds = new Set<string>();
    for (const row of rows) {
      if (row.ingredientId) touchedIds.add(row.ingredientId);
      const parsed = parseBRLToCents(row.priceText);
      if (parsed !== null) totalCents += parsed;
    }
    const affectedProducts = new Set<string>();
    for (const r of recipeItems) {
      if (touchedIds.has(r.ingredientId)) affectedProducts.add(r.productId);
    }
    return {
      totalCents,
      itemsCount: rows.length,
      affectedProductsCount: affectedProducts.size,
    };
  }, [rows, recipeItems]);

  function findNextUnselectedIngredient(): Ingredient | undefined {
    return ingredients.find((ing) => !selectedIds.has(ing.id)) ?? ingredients[0];
  }

  function handleAddRow() {
    const nextIng = findNextUnselectedIngredient();
    setRows((prev) => [...prev, buildInitialRow(nextIng, prev.length)]);
    setError(null);
  }

  function handleRemoveRow(key: string) {
    setRows((prev) => prev.filter((r) => r.key !== key));
  }

  function handleChangeIngredient(key: string, nextIngredientId: string) {
    const ing = ingredientsById.get(nextIngredientId);
    setRows((prev) =>
      prev.map((row) => {
        if (row.key !== key) return row;
        if (!ing) return { ...row, ingredientId: nextIngredientId };
        return {
          ...row,
          ingredientId: ing.id,
          unit: ing.unit,
          quantityText: formatQtyText(ing.packageQuantity),
          priceText: centsToInputString(ing.packagePriceCents),
        };
      })
    );
  }

  async function handleSaveInlineIngredient() {
    setNewIngError(null);
    const qty = parsePositiveQuantity(newIngQtyText);
    if (qty === null) {
      setNewIngError('Informe uma quantidade válida (maior que zero).');
      return;
    }
    const priceCents = parseBRLToCents(newIngPriceText);
    if (priceCents === null) {
      setNewIngError('Informe o valor pago válido (ex.: 18,90).');
      return;
    }

    setSavingNewIng(true);
    try {
      const createdId = await onCreateIngredient({
        name: newIngName,
        unit: newIngUnit,
        packageQuantity: qty,
        packagePriceCents: priceCents,
        notes: supplierOrNotes.trim() ? `Compra — ${supplierOrNotes.trim()}` : '',
        recordedDate: purchaseDate || todayIso,
      });

      setRows((prev) => [
        ...prev,
        {
          key: `buy-${Date.now()}-${prev.length}`,
          ingredientId: createdId,
          quantityText: formatQtyText(qty),
          unit: newIngUnit,
          priceText: centsToInputString(priceCents),
          notes: '',
        },
      ]);

      setNewIngName('');
      setNewIngQtyText('1');
      setNewIngPriceText('');
      setShowNewIng(false);
    } catch (err) {
      setNewIngError(err instanceof Error ? err.message : 'Erro ao cadastrar ingrediente.');
    } finally {
      setSavingNewIng(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (rows.length === 0) {
      setError('Adicione pelo menos um ingrediente na lista da compra.');
      return;
    }

    const parsedItems: IngredientPurchaseInput['items'] = [];
    for (let i = 0; i < rows.length; i += 1) {
      const row = rows[i];
      const ing = ingredientsById.get(row.ingredientId);
      if (!ing) {
        setError(`Item ${i + 1}: selecione um ingrediente.`);
        return;
      }
      const qty = parsePositiveQuantity(row.quantityText);
      if (qty === null) {
        setError(`Informe uma quantidade válida para "${ing.name}".`);
        return;
      }
      const priceCents = parseBRLToCents(row.priceText);
      if (priceCents === null) {
        setError(`Informe o valor pago para "${ing.name}".`);
        return;
      }
      parsedItems.push({
        ingredientId: ing.id,
        packageQuantity: qty,
        unit: row.unit,
        packagePriceCents: priceCents,
        notes: row.notes,
      });
    }

    const payload: IngredientPurchaseInput = {
      purchaseDate: purchaseDate || todayIso,
      supplierOrNotes,
      items: parsedItems,
    };

    const check = validateBulkIngredientPurchase(payload, ingredientsById, recipeItems, customUnits);
    if (!check.valid) {
      setError(check.errors[0]);
      return;
    }

    setSubmitting(true);
    try {
      const result = await onRegisterPurchase(payload);
      const ingLabel =
        result.updatedIngredientsCount === 1
          ? '1 ingrediente atualizado'
          : `${result.updatedIngredientsCount} ingredientes atualizados`;
      const prodLabel =
        result.affectedProductsCount === 0
          ? ''
          : result.affectedProductsCount === 1
            ? ' e 1 receita recalculada'
            : ` e ${result.affectedProductsCount} receitas recalculadas`;
      onPurchaseCompleted(
        `Compra registrada (${formatBRL(result.totalSpentCents)}): ${ingLabel}${prodLabel}.`
      );
      clearPersisted();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao registrar entrada de compra.');
    } finally {
      setSubmitting(false);
    }
  }

  return {
    purchaseDate,
    setPurchaseDate,
    supplierOrNotes,
    setSupplierOrNotes,
    rows,
    setRows,
    error,
    submitting,
    showNewIng,
    setShowNewIng,
    newIngName,
    setNewIngName,
    newIngQtyText,
    setNewIngQtyText,
    newIngUnit,
    setNewIngUnit,
    newIngPriceText,
    setNewIngPriceText,
    newIngError,
    setNewIngError,
    savingNewIng,
    measureUnitOptions,
    ingredientsById,
    selectedIds,
    liveTotals,
    handleAddRow,
    handleRemoveRow,
    handleChangeIngredient,
    handleSaveInlineIngredient,
    handleSubmit,
    handleClose,
  };
}
