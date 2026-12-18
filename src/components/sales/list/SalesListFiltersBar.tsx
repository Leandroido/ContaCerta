import { X } from 'lucide-react';
import { formatBRL } from '@/src/utils/ledger';

interface SalesListFiltersBarProps {
  salesStartDate: string;
  setSalesStartDate: (val: string) => void;
  salesEndDate: string;
  setSalesEndDate: (val: string) => void;
  filteredSalesTotals: { activeCount: number; totalCents: number };
}

/**
 * Barra de filtro por período e totalizador de vendas ativas da aba de Vendas.
 */
export function SalesListFiltersBar({
  salesStartDate,
  setSalesStartDate,
  salesEndDate,
  setSalesEndDate,
  filteredSalesTotals,
}: SalesListFiltersBarProps) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl px-4 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
      <div className="flex flex-wrap items-end gap-2.5">
        <div>
          <label className="block text-[11px] font-medium text-slate-500 mb-1">De</label>
          <input
            type="date"
            value={salesStartDate}
            onChange={(e) => setSalesStartDate(e.target.value)}
            className="min-h-[42px] sm:min-h-0 px-2.5 py-1.5 text-sm sm:text-xs font-mono bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
        </div>
        <div>
          <label className="block text-[11px] font-medium text-slate-500 mb-1">Até</label>
          <input
            type="date"
            value={salesEndDate}
            onChange={(e) => setSalesEndDate(e.target.value)}
            className="min-h-[42px] sm:min-h-0 px-2.5 py-1.5 text-sm sm:text-xs font-mono bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
        </div>
        {(salesStartDate || salesEndDate) && (
          <button
            type="button"
            onClick={() => {
              setSalesStartDate('');
              setSalesEndDate('');
            }}
            className="min-h-[42px] sm:min-h-0 inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg"
          >
            <X className="w-3.5 h-3.5" />
            Limpar período
          </button>
        )}
      </div>

      <div className="flex items-baseline justify-between lg:justify-end gap-3 border-t lg:border-t-0 pt-2.5 lg:pt-0 border-slate-100">
        <span className="text-xs text-slate-500">
          Total de vendas ({filteredSalesTotals.activeCount}{' '}
          {filteredSalesTotals.activeCount === 1 ? 'venda' : 'vendas'}):
        </span>
        <span className="text-base font-bold font-mono tabular-nums text-slate-900">
          {formatBRL(filteredSalesTotals.totalCents)}
        </span>
      </div>
    </div>
  );
}
