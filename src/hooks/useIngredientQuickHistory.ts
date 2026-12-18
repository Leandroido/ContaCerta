import React, { useState } from 'react';
import { centsToInputString, getTodayISODate, parseBRLToCents, parsePositiveQuantity } from '@/src/utils/ledger';
import type { Ingredient, IngredientInput, IngredientPriceHistoryEntry } from '@/src/types/ledger';

interface UseIngredientQuickHistoryOptions {
  todayIso: string;
  ingredientsById: Map<string, Ingredient>;
  historyByIngredientId: Map<string, IngredientPriceHistoryEntry[]>;
  onLoadIngredientHistory?: (ingredientId: string) => Promise<void>;
  onUpdateIngredient: (
    ingredientId: string,
    input: IngredientInput,
    options?: { forceLogHistory?: boolean }
  ) => Promise<void>;
  onClearPersisted: () => void;
}

/**
 * Gerencia o modal de histórico de preços e o lançamento rápido de nova cotação de ingrediente.
 */
export function useIngredientQuickHistory({
  todayIso,
  ingredientsById,
  historyByIngredientId,
  onLoadIngredientHistory,
  onUpdateIngredient,
  onClearPersisted,
}: UseIngredientQuickHistoryOptions) {
  const [historyIngredientId, setHistoryIngredientId] = useState<string | null>(null);
  const [selectedHistoryEntryId, setSelectedHistoryEntryId] = useState<string | null>(null);
  const [quickHistoryFormOpen, setQuickHistoryFormOpen] = useState(false);
  const [quickHistoryPriceText, setQuickHistoryPriceText] = useState('');
  const [quickHistoryQtyText, setQuickHistoryQtyText] = useState('');
  const [quickHistoryDate, setQuickHistoryDate] = useState(todayIso || getTodayISODate());
  const [quickHistoryNotes, setQuickHistoryNotes] = useState('');
  const [quickHistoryError, setQuickHistoryError] = useState<string | null>(null);
  const [savingQuickHistory, setSavingQuickHistory] = useState(false);

  const historyIngredient = historyIngredientId ? ingredientsById.get(historyIngredientId) ?? null : null;
  const historyEntries = historyIngredientId ? historyByIngredientId.get(historyIngredientId) ?? [] : [];

  function openHistoryModal(ing: Ingredient) {
    setHistoryIngredientId(ing.id);
    setSelectedHistoryEntryId(null);
    setQuickHistoryFormOpen(false);
    setQuickHistoryPriceText(centsToInputString(ing.packagePriceCents));
    setQuickHistoryQtyText(String(ing.packageQuantity).replace('.', ','));
    setQuickHistoryDate(todayIso);
    setQuickHistoryNotes('');
    setQuickHistoryError(null);
    if (onLoadIngredientHistory) void onLoadIngredientHistory(ing.id);
  }

  async function handleSaveQuickHistory(e: React.FormEvent) {
    e.preventDefault();
    if (!historyIngredient) return;
    setQuickHistoryError(null);
    const qty = parsePositiveQuantity(quickHistoryQtyText);
    if (qty === null) { setQuickHistoryError('Informe uma quantidade válida (maior que zero).'); return; }
    const priceCents = parseBRLToCents(quickHistoryPriceText);
    if (priceCents === null) { setQuickHistoryError('Informe um valor válido (ex.: 22,00).'); return; }

    setSavingQuickHistory(true);
    try {
      await onUpdateIngredient(
        historyIngredient.id,
        {
          name: historyIngredient.name, unit: historyIngredient.unit,
          packageQuantity: qty, packagePriceCents: priceCents,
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

  return {
    historyIngredientId, setHistoryIngredientId, historyIngredient, historyEntries,
    selectedHistoryEntryId, setSelectedHistoryEntryId,
    quickHistoryFormOpen, setQuickHistoryFormOpen,
    quickHistoryPriceText, setQuickHistoryPriceText,
    quickHistoryQtyText, setQuickHistoryQtyText,
    quickHistoryDate, setQuickHistoryDate,
    quickHistoryNotes, setQuickHistoryNotes,
    quickHistoryError, setQuickHistoryError, savingQuickHistory,
    openHistoryModal, handleSaveQuickHistory,
  };
}
