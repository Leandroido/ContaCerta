import React, { useEffect } from 'react';
import { Plus, X } from 'lucide-react';
import { IngredientPriceHistoryChart } from '@/src/components/IngredientPriceHistoryChart';
import { formatProductQtyText } from '@/src/hooks/useProductsCatalog';
import {
  BLUEPRINT_LIMITS,
  convertQuantityBetweenUnits,
  formatBRL,
  formatDateBR,
  formatIngredientNormalizedCost,
} from '@/src/utils/ledger';
import type { CustomUnit, Ingredient, IngredientPriceHistoryEntry } from '@/src/types/ledger';

interface IngredientHistoryModalProps {
  historyIngredient: Ingredient | null;
  historyEntries: IngredientPriceHistoryEntry[];
  customUnits: CustomUnit[];
  loadingPriceHistory: boolean;
  canEdit: boolean;
  selectedHistoryEntryId: string | null;
  setSelectedHistoryEntryId: (id: string | null) => void;
  quickHistoryFormOpen: boolean;
  setQuickHistoryFormOpen: (open: boolean) => void;
  quickHistoryPriceText: string;
  setQuickHistoryPriceText: (value: string) => void;
  quickHistoryQtyText: string;
  setQuickHistoryQtyText: (value: string) => void;
  quickHistoryDate: string;
  setQuickHistoryDate: (value: string) => void;
  quickHistoryNotes: string;
  setQuickHistoryNotes: (value: string) => void;
  quickHistoryError: string | null;
  setQuickHistoryError: (err: string | null) => void;
  savingQuickHistory: boolean;
  onClose: () => void;
  onSaveQuickHistory: (e: React.FormEvent) => Promise<void>;
}

/**
 * Modal de histórico de preços, variação percentual e registro rápido de cotação por ingrediente.
 * Suporta fechamento via teclado (tecla Escape).
 */
export function IngredientHistoryModal({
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
}: IngredientHistoryModalProps) {
  useEffect(() => {
    if (!historyIngredient) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && !savingQuickHistory) {
        onClose();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [historyIngredient, savingQuickHistory, onClose]);

  if (!historyIngredient) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/50">
      <div className="bg-white border border-slate-200 rounded-t-2xl sm:rounded-xl w-full max-w-3xl p-5 sm:p-6 space-y-4 max-h-[92dvh] overflow-y-auto pb-safe">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Histórico de Preços — {historyIngredient.name}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
              Atual: {formatBRL(historyIngredient.packagePriceCents)} / {formatProductQtyText(historyIngredient.packageQuantity)}{' '}
              {historyIngredient.unit} (
              {formatIngredientNormalizedCost(
                historyIngredient.packagePriceCents,
                historyIngredient.packageQuantity,
                historyIngredient.unit
              )}
              )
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
          <div>
            {!quickHistoryFormOpen ? (
              <button
                type="button"
                onClick={() => {
                  setQuickHistoryFormOpen(true);
                  setQuickHistoryError(null);
                }}
                className="min-h-[40px] sm:min-h-0 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg"
              >
                <Plus className="w-3.5 h-3.5" />
                Registrar Nova Cotação / Preço
              </button>
            ) : (
              <form
                onSubmit={onSaveQuickHistory}
                className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-900">Registrar atualização de preço</span>
                  <button
                    type="button"
                    onClick={() => setQuickHistoryFormOpen(false)}
                    className="text-xs text-slate-500 hover:text-slate-900"
                  >
                    Cancelar
                  </button>
                </div>
                {quickHistoryError && (
                  <div className="p-2 text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg">
                    {quickHistoryError}
                  </div>
                )}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div>
                    <label className="block text-[11px] text-slate-600 mb-1">
                      Qtd. ({historyIngredient.unit})
                    </label>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={quickHistoryQtyText}
                      onChange={(e) => setQuickHistoryQtyText(e.target.value)}
                      className="w-full px-2.5 py-2 sm:py-1.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-600 mb-1">Novo valor (R$)</label>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={quickHistoryPriceText}
                      onChange={(e) => setQuickHistoryPriceText(e.target.value)}
                      className="w-full px-2.5 py-2 sm:py-1.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-600 mb-1">Data</label>
                    <input
                      type="date"
                      value={quickHistoryDate}
                      onChange={(e) => setQuickHistoryDate(e.target.value)}
                      className="w-full px-2.5 py-2 sm:py-1.5 text-sm font-mono bg-white border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-600 mb-1">Observação</label>
                    <input
                      type="text"
                      maxLength={BLUEPRINT_LIMITS.INGREDIENT_NOTES_MAX}
                      value={quickHistoryNotes}
                      onChange={(e) => setQuickHistoryNotes(e.target.value)}
                      placeholder="Fornecedor / nota"
                      className="w-full px-2.5 py-2 sm:py-1.5 text-sm bg-white border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={savingQuickHistory}
                    className="min-h-[40px] sm:min-h-0 px-3.5 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg disabled:opacity-60"
                  >
                    {savingQuickHistory ? 'Salvando...' : 'Salvar Cotação'}
                  </button>
                </div>
              </form>
            )}
          </div>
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

            <div className="border border-slate-200 rounded-lg overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 font-medium text-slate-500">
                    <th className="py-2 px-3">Data</th>
                    <th className="py-2 px-3 text-right">Medida</th>
                    <th className="py-2 px-3 text-right">Valor</th>
                    <th className="py-2 px-3 text-right">Custo Unit.</th>
                    <th className="py-2 px-3 text-right">Variação</th>
                    <th className="py-2 px-3">Observação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {historyEntries.map((entry, idx) => {
                    const prev = historyEntries[idx + 1];
                    let deltaPct: number | null = null;
                    if (prev && entry.packageQuantity > 0 && prev.packageQuantity > 0) {
                      const prevQtyInEntryUnit = convertQuantityBetweenUnits(
                        prev.packageQuantity,
                        prev.unit,
                        entry.unit,
                        customUnits
                      );
                      if (prevQtyInEntryUnit !== null && prevQtyInEntryUnit > 0) {
                        const curPerUnit = entry.packagePriceCents / entry.packageQuantity;
                        const prevPerUnit = prev.packagePriceCents / prevQtyInEntryUnit;
                        if (prevPerUnit > 0) {
                          deltaPct = ((curPerUnit - prevPerUnit) / prevPerUnit) * 100;
                        }
                      }
                    }
                    const isRowSelected = selectedHistoryEntryId === entry.id;

                    return (
                      <tr
                        key={entry.id}
                        onClick={() => setSelectedHistoryEntryId(entry.id)}
                        className={`cursor-pointer transition-colors ${
                          isRowSelected ? 'bg-slate-100/90' : 'hover:bg-slate-50'
                        }`}
                      >
                        <td className="py-2 px-3 font-mono text-slate-600 whitespace-nowrap">
                          {formatDateBR(entry.recordedDate)}
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                          {formatProductQtyText(entry.packageQuantity)} {entry.unit}
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums font-medium text-slate-900 whitespace-nowrap">
                          {formatBRL(entry.packagePriceCents)}
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                          {formatIngredientNormalizedCost(
                            entry.packagePriceCents,
                            entry.packageQuantity,
                            entry.unit
                          )}
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                          {deltaPct === null ? (
                            <span className="text-slate-400">—</span>
                          ) : Math.abs(deltaPct) < 0.05 ? (
                            <span className="text-slate-500">0,0%</span>
                          ) : (
                            <span className={deltaPct > 0 ? 'text-red-700 font-medium' : 'text-emerald-700 font-medium'}>
                              {deltaPct > 0 ? '+' : ''}
                              {deltaPct.toFixed(1).replace('.', ',')}%
                            </span>
                          )}
                        </td>
                        <td className="py-2 px-3 text-slate-600">{entry.notes || '—'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
