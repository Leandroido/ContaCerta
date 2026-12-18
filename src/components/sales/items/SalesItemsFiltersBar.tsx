import { X } from 'lucide-react';
import { formatBRL } from '@/src/utils/ledger';
import { formatQuantityBR } from '@/src/utils/salesAnalytics';

interface SalesItemsFiltersBarProps {
  itemsStartDate: string;
  setItemsStartDate: (val: string) => void;
  itemsEndDate: string;
  setItemsEndDate: (val: string) => void;
  selectedItemFilter: string;
  setSelectedItemFilter: (val: string) => void;
  distinctProductNames: string[];
  filteredItemsTotals: { totalQuantity: number; totalCents: number; distinctUnits: string[] };
}

/**
 * Barra de filtros por período/produto e resumo de totais da aba de Itens Vendidos.
 */
export function SalesItemsFiltersBar({
  itemsStartDate,
  setItemsStartDate,
  itemsEndDate,
  setItemsEndDate,
  selectedItemFilter,
  setSelectedItemFilter,
  distinctProductNames,
  filteredItemsTotals,
}: SalesItemsFiltersBarProps) {
  const hasFilters = Boolean(itemsStartDate || itemsEndDate || selectedItemFilter !== 'all');
  const unitLabel =
    filteredItemsTotals.distinctUnits.length === 1
      ? filteredItemsTotals.distinctUnits[0]
      : filteredItemsTotals.totalQuantity === 1
        ? 'item'
        : 'itens';

  return (
    <div className="bg-white border border-slate-200 rounded-xl px-4 py-3.5 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
      <div className="flex flex-wrap items-end gap-2.5">
        <div>
          <label className="block text-[11px] font-medium text-slate-500 mb-1">De</label>
          <input
            type="date"
            value={itemsStartDate}
            onChange={(e) => setItemsStartDate(e.target.value)}
            className="min-h-[42px] sm:min-h-0 px-2.5 py-1.5 text-sm sm:text-xs font-mono bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
        </div>
        <div>
          <label className="block text-[11px] font-medium text-slate-500 mb-1">Até</label>
          <input
            type="date"
            value={itemsEndDate}
            onChange={(e) => setItemsEndDate(e.target.value)}
            className="min-h-[42px] sm:min-h-0 px-2.5 py-1.5 text-sm sm:text-xs font-mono bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
        </div>
        <div className="min-w-[180px] flex-1 sm:flex-initial">
          <label className="block text-[11px] font-medium text-slate-500 mb-1">Item / Produto</label>
          <select
            value={selectedItemFilter}
            onChange={(e) => setSelectedItemFilter(e.target.value)}
            className="w-full min-h-[42px] sm:min-h-0 px-2.5 py-1.5 text-sm sm:text-xs bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
          >
            <option value="all">Todos os itens ({distinctProductNames.length})</option>
            {distinctProductNames.map((name) => (
              <option key={name} value={name}>{name}</option>
            ))}
          </select>
        </div>
        {hasFilters && (
          <button
            type="button"
            onClick={() => {
              setItemsStartDate('');
              setItemsEndDate('');
              setSelectedItemFilter('all');
            }}
            className="min-h-[42px] sm:min-h-0 inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg"
          >
            <X className="w-3.5 h-3.5" />
            Limpar filtros
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-baseline justify-between xl:justify-end gap-x-3 gap-y-1 border-t xl:border-t-0 pt-2.5 xl:pt-0 border-slate-100">
        <span className="text-xs text-slate-500">Total de itens vendidos:</span>
        <span className="text-sm font-bold font-mono tabular-nums text-slate-900">
          {formatQuantityBR(filteredItemsTotals.totalQuantity)} {unitLabel}
        </span>
        <span className="text-slate-300" aria-hidden="true">·</span>
        <span className="text-base font-bold font-mono tabular-nums text-slate-900">
          {formatBRL(filteredItemsTotals.totalCents)}
        </span>
      </div>
    </div>
  );
}
