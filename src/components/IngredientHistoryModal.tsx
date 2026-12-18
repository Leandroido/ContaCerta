import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { IngredientPriceHistoryChart } from '@/src/components/IngredientPriceHistoryChart';
import { IngredientHistoryTable } from '@/src/components/products/ingredients/IngredientHistoryTable';
import { IngredientQuickHistoryForm } from '@/src/components/products/ingredients/IngredientQuickHistoryForm';
import { formatProductQtyText } from '@/src/hooks/useProductsCatalog';
import { formatBRL, formatIngredientNormalizedCost } from '@/src/utils/ledger';
import type { IngredientHistoryModalProps } from '@/src/types/ingredientHistory';

/**
 * Modal de histórico de preços, variação percentual e registro rápido de cotação por ingrediente.
 * Suporta fechamento via teclado (tecla Escape).
 */
export function IngredientHistoryModal(props: IngredientHistoryModalProps) {
  const {
    historyIngredient,
    historyEntries,
    customUnits,
    loadingPriceHistory,
    canEdit,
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
    onClose,
    onSaveQuickHistory,
  } = props;

  useEffect(() => {
    if (!historyIngredient) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && !savingQuickHistory) onClose();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [historyIngredient, savingQuickHistory, onClose]);

  if (!historyIngredient) return null;

  const currentNormalizedCost = formatIngredientNormalizedCost(
    historyIngredient.packagePriceCents,
    historyIngredient.packageQuantity,
    historyIngredient.unit
  );

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/50">
      <div className="bg-white border border-slate-200 rounded-t-2xl sm:rounded-xl w-full max-w-3xl p-5 sm:p-6 space-y-4 max-h-[92dvh] overflow-y-auto pb-safe">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Histórico de Preços — {historyIngredient.name}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
              Atual: {formatBRL(historyIngredient.packagePriceCents)} /{' '}
              {formatProductQtyText(historyIngredient.packageQuantity)} {historyIngredient.unit} (
              {currentNormalizedCost})
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {canEdit && (
          <IngredientQuickHistoryForm
            unit={historyIngredient.unit}
            open={quickHistoryFormOpen}
            onOpenChange={setQuickHistoryFormOpen}
            priceText={quickHistoryPriceText}
            onPriceTextChange={setQuickHistoryPriceText}
            qtyText={quickHistoryQtyText}
            onQtyTextChange={setQuickHistoryQtyText}
            date={quickHistoryDate}
            onDateChange={setQuickHistoryDate}
            notes={quickHistoryNotes}
            onNotesChange={setQuickHistoryNotes}
            error={quickHistoryError}
            onClearError={() => setQuickHistoryError(null)}
            saving={savingQuickHistory}
            onSubmit={onSaveQuickHistory}
          />
        )}

        {loadingPriceHistory && historyEntries.length === 0 ? (
          <div className="py-8 px-4 text-center text-xs text-slate-500 border border-slate-200 rounded-lg">
            Carregando histórico de compras do ingrediente...
          </div>
        ) : historyEntries.length === 0 ? (
          <p className="text-sm text-slate-500 py-6 text-center border border-dashed border-slate-200 rounded-lg">
            Nenhum registro histórico encontrado para este ingrediente.
          </p>
        ) : (
          <>
            <IngredientPriceHistoryChart
              entries={historyEntries}
              targetUnit={historyIngredient.unit}
              customUnits={customUnits}
              selectedEntryId={selectedHistoryEntryId}
              onSelectEntry={setSelectedHistoryEntryId}
            />
            <IngredientHistoryTable
              entries={historyEntries}
              customUnits={customUnits}
              selectedEntryId={selectedHistoryEntryId}
              onSelectEntry={setSelectedHistoryEntryId}
            />
          </>
        )}
      </div>
    </div>
  );
}
