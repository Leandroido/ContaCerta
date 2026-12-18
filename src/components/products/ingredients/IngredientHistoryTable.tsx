import React from 'react';
import { formatProductQtyText } from '@/src/hooks/useProductsCatalog';
import { computeIngredientPriceDeltaPct } from '@/src/utils/ingredients/ingredientPriceDelta';
import { formatBRL, formatDateBR, formatIngredientNormalizedCost } from '@/src/utils/ledger';
import type { CustomUnit, IngredientPriceHistoryEntry } from '@/src/types/ledger';

interface IngredientHistoryTableProps {
  entries: IngredientPriceHistoryEntry[];
  customUnits: CustomUnit[];
  selectedEntryId: string | null;
  onSelectEntry: (id: string) => void;
}

/**
 * Tabela cronológica do histórico de preços de um ingrediente com custo unitário
 * normalizado e variação percentual entre cotações consecutivas.
 */
export function IngredientHistoryTable({
  entries,
  customUnits,
  selectedEntryId,
  onSelectEntry,
}: IngredientHistoryTableProps) {
  return (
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
          {entries.map((entry, idx) => {
            const deltaPct = computeIngredientPriceDeltaPct(entry, entries[idx + 1], customUnits);
            const isRowSelected = selectedEntryId === entry.id;

            return (
              <tr
                key={entry.id}
                onClick={() => onSelectEntry(entry.id)}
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
  );
}
