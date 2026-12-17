import React, { useMemo, useState } from 'react';
import {
  centsToInputString,
  getTodayISODate,
  parseBRLToCents,
  parsePositiveQuantity,
} from '@/src/utils/ledger';
import type {
  Ingredient,
  IngredientInput,
  IngredientPriceHistoryEntry,
  MeasureUnit,
  RecipeItem,
} from '@/src/types/ledger';

export interface IngredientFormState {
  name: string;
  unit: MeasureUnit;
  packageQuantityText: string;
  packagePriceText: string;
  recordedDate: string;
  notes: string;
}

export function createEmptyIngredientForm(todayIso: string): IngredientFormState {
  return {
    name: '',
    unit: 'kg',
    packageQuantityText: '1',
    packagePriceText: '',
    recordedDate: todayIso,
    notes: '',
  };
}

interface UseIngredientCatalogOptions {
  todayIso: string;
  ingredients: Ingredient[];
  ingredientPriceHistory: IngredientPriceHistoryEntry[];
  recipeItems: RecipeItem[];
  onLoadIngredientHistory?: (ingredientId: string) => Promise<void>;
  onCreateIngredient: (input: IngredientInput) => Promise<string>;
  onUpdateIngredient: (
    ingredientId: string,
    input: IngredientInput,
    options?: { forceLogHistory?: boolean }
  ) => Promise<void>;
  onDeleteIngredient: (ingredientId: string) => Promise<void>;
  onClearPersisted: () => void;
}

/**
 * Gerencia estado de busca, cadastro, compra e histórico de preços de ingredientes.
 */
export function useIngredientCatalog({
  todayIso,
  ingredients,
  ingredientPriceHistory,
  recipeItems,
  onLoadIngredientHistory,
  onCreateIngredient,
  onUpdateIngredient,
  onDeleteIngredient,
  onClearPersisted,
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

  const [historyIngredientId, setHistoryIngredientId] = useState<string | null>(null);
  const [selectedHistoryEntryId, setSelectedHistoryEntryId] = useState<string | null>(null);
  const [quickHistoryFormOpen, setQuickHistoryFormOpen] = useState(false);
  const [quickHistoryPriceText, setQuickHistoryPriceText] = useState('');
  const [quickHistoryQtyText, setQuickHistoryQtyText] = useState('');
  const [quickHistoryDate, setQuickHistoryDate] = useState(todayIso || getTodayISODate());
  const [quickHistoryNotes, setQuickHistoryNotes] = useState('');
  const [quickHistoryError, setQuickHistoryError] = useState<string | null>(null);
  const [savingQuickHistory, setSavingQuickHistory] = useState(false);

  const ingredientsById = useMemo(() => {
    const map = new Map<string, Ingredient>();
    for (const ing of ingredients) {
      map.set(ing.id, ing);
    }
    return map;
  }, [ingredients]);

  const recipeCountByIngredientId = useMemo(() => {
    const map = new Map<string, Set<string>>();
    for (const r of recipeItems) {
      const set = map.get(r.ingredientId) ?? new Set<string>();
      set.add(r.productId);
      map.set(r.ingredientId, set);
    }
    return map;
  }, [recipeItems]);

  const historyByIngredientId = useMemo(() => {
    const map = new Map<string, IngredientPriceHistoryEntry[]>();
    for (const h of ingredientPriceHistory) {
      const list = map.get(h.ingredientId) ?? [];
      list.push(h);
      map.set(h.ingredientId, list);
    }
    for (const list of map.values()) {
      list.sort((a, b) => b.recordedDate.localeCompare(a.recordedDate) || b.createdAtMs - a.createdAtMs);
    }
    return map;
  }, [ingredientPriceHistory]);

  const filteredIngredients = useMemo(() => {
    const q = ingSearch.trim().toLowerCase();
    if (!q) return ingredients;
    return ingredients.filter(
      (ing) => ing.name.toLowerCase().includes(q) || ing.notes.toLowerCase().includes(q)
    );
  }, [ingredients, ingSearch]);

  function openCreateIngredientModal() {
    setEditingIngredient(null);
    setIngForm(createEmptyIngredientForm(todayIso));
    setForceLogHistory(false);
    setIngFormError(null);
    setIngModalOpen(true);
  }

  function openEditIngredientModal(ing: Ingredient) {
    setEditingIngredient(ing);
    setIngForm({
      name: ing.name,
      unit: ing.unit,
      packageQuantityText: String(ing.packageQuantity).replace('.', ','),
      packagePriceText: centsToInputString(ing.packagePriceCents),
      recordedDate: todayIso,
      notes: ing.notes,
    });
    setForceLogHistory(true);
    setIngFormError(null);
    setIngModalOpen(true);
  }

  async function handleIngredientSubmit(e: React.FormEvent) {
    e.preventDefault();
    setIngFormError(null);

    const qty = parsePositiveQuantity(ingForm.packageQuantityText);
    if (qty === null) {
      setIngFormError('Informe uma quantidade de referência válida (maior que zero).');
      return;
    }
    const priceCents = parseBRLToCents(ingForm.packagePriceText);
    if (priceCents === null) {
      setIngFormError('Informe um preço válido (ex.: 24,50).');
      return;
    }

    const payload: IngredientInput = {
      name: ingForm.name,
      unit: ingForm.unit,
      packageQuantity: qty,
      packagePriceCents: priceCents,
      notes: ingForm.notes,
      recordedDate: ingForm.recordedDate || todayIso,
    };

    setIngSubmitting(true);
    try {
      if (editingIngredient) {
        await onUpdateIngredient(editingIngredient.id, payload, { forceLogHistory });
      } else {
        await onCreateIngredient(payload);
      }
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
    try {
      await onDeleteIngredient(ingredientId);
    } catch (err) {
      setIngActionError(err instanceof Error ? err.message : 'Erro ao excluir ingrediente.');
    } finally {
      setConfirmDeleteIngId(null);
    }
  }

  function openHistoryModal(ing: Ingredient) {
    setHistoryIngredientId(ing.id);
    setSelectedHistoryEntryId(null);
    setQuickHistoryFormOpen(false);
    setQuickHistoryPriceText(centsToInputString(ing.packagePriceCents));
    setQuickHistoryQtyText(String(ing.packageQuantity).replace('.', ','));
    setQuickHistoryDate(todayIso);
    setQuickHistoryNotes('');
    setQuickHistoryError(null);
    if (onLoadIngredientHistory) {
      void onLoadIngredientHistory(ing.id);
    }
  }

  const historyIngredient = historyIngredientId ? ingredientsById.get(historyIngredientId) ?? null : null;
  const historyEntries = historyIngredientId ? historyByIngredientId.get(historyIngredientId) ?? [] : [];

  async function handleSaveQuickHistory(e: React.FormEvent) {
    e.preventDefault();
    if (!historyIngredient) return;
    setQuickHistoryError(null);

    const qty = parsePositiveQuantity(quickHistoryQtyText);
    if (qty === null) {
      setQuickHistoryError('Informe uma quantidade válida (maior que zero).');
      return;
    }
    const priceCents = parseBRLToCents(quickHistoryPriceText);
    if (priceCents === null) {
      setQuickHistoryError('Informe um valor válido (ex.: 22,00).');
      return;
    }

    setSavingQuickHistory(true);
    try {
      await onUpdateIngredient(
        historyIngredient.id,
        {
          name: historyIngredient.name,
          unit: historyIngredient.unit,
          packageQuantity: qty,
          packagePriceCents: priceCents,
          notes: quickHistoryNotes.trim() || historyIngredient.notes,
          recordedDate: quickHistoryDate || todayIso,
        },
        { forceLogHistory: true }
      );
      onClearPersisted();
      setQuickHistoryFormOpen(false);
      setQuickHistoryNotes('');
    } catch (err) {
      setQuickHistoryError(err instanceof Error ? err.message : 'Erro ao registrar preço.');
    } finally {
      setSavingQuickHistory(false);
    }
  }

  const ingPreviewQty = parsePositiveQuantity(ingForm.packageQuantityText);
  const ingPreviewPrice = parseBRLToCents(ingForm.packagePriceText);

  return {
    ingSearch,
    setIngSearch,
    ingModalOpen,
    setIngModalOpen,
    editingIngredient,
    setEditingIngredient,
    ingForm,
    setIngForm,
    forceLogHistory,
    setForceLogHistory,
    ingSubmitting,
    ingFormError,
    confirmDeleteIngId,
    setConfirmDeleteIngId,
    ingActionError,
    setIngActionError,
    purchaseModalOpen,
    setPurchaseModalOpen,
    purchaseSuccessMessage,
    setPurchaseSuccessMessage,
    historyIngredientId,
    setHistoryIngredientId,
    historyIngredient,
    historyEntries,
    selectedHistoryEntryId,
    setSelectedHistoryEntryId,
    quickHistoryFormOpen,
    setQuickHistoryFormOpen,
    quickHistoryPriceText,
    setQuickHistoryPriceText,
    quickHistoryQtyText,
    setQuickHistoryQtyText,
    quickHistoryDate,
    setQuickHistoryDate,
    quickHistoryNotes,
    setQuickHistoryNotes,
    quickHistoryError,
    setQuickHistoryError,
    savingQuickHistory,
    ingredientsById,
    recipeCountByIngredientId,
    historyByIngredientId,
    filteredIngredients,
    ingPreviewQty,
    ingPreviewPrice,
    openCreateIngredientModal,
    openEditIngredientModal,
    handleIngredientSubmit,
    handleDeleteIngredient,
    openHistoryModal,
    handleSaveQuickHistory,
  };
}
