import { Calendar } from 'lucide-react';
import { formatBRL, formatDateBR } from '@/src/utils/ledger';
import type { PeriodPreset } from '@/src/utils/salesAnalytics';

const PRESET_OPTIONS: ReadonlyArray<{ id: Exclude<PeriodPreset, 'custom'>; label: string }> = [
  { id: 'current_month', label: 'Mês atual' },
  { id: '3m', label: '3 meses' },
  { id: '6m', label: '6 meses' },
  { id: '12m', label: 'Últimos 12 meses' },
];

interface SalesPeriodSelectorCardProps {
  preset: PeriodPreset;
  effectiveStart: string;
  effectiveEnd: string;
  periodTotalSalesCents: number;
  periodTotalSalesCount: number;
  onSelectPreset: (nextPreset: Exclude<PeriodPreset, 'custom'>) => void;
  onCustomDateChange: (field: 'start' | 'end', value: string) => void;
}

/**
 * Cartão de seleção de período compartilhado pelos gráficos analíticos de vendas.
 */
export function SalesPeriodSelectorCard({
  preset,
  effectiveStart,
  effectiveEnd,
  periodTotalSalesCents,
  periodTotalSalesCount,
  onSelectPreset,
  onCustomDateChange,
}: SalesPeriodSelectorCardProps) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Calendar className="w-4 h-4 text-slate-600 shrink-0" />
          <h2 className="text-sm font-semibold text-slate-900">Período dos Gráficos</h2>
          <span className="text-xs text-slate-500 font-mono hidden sm:inline">
            ({formatDateBR(effectiveStart)} a {formatDateBR(effectiveEnd)})
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {PRESET_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onSelectPreset(opt.id)}
              className={`min-h-[38px] sm:min-h-0 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                preset === opt.id
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-end gap-3 pt-1 border-t border-slate-100">
        <div>
          <label className="block text-[11px] font-medium text-slate-500 mb-1">Data inicial</label>
          <input
            type="date"
            value={effectiveStart}
            onChange={(e) => onCustomDateChange('start', e.target.value)}
            className="w-full sm:w-auto min-h-[42px] sm:min-h-0 px-2.5 py-1.5 text-sm sm:text-xs font-mono bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
        </div>
        <div>
          <label className="block text-[11px] font-medium text-slate-500 mb-1">Data final</label>
          <input
            type="date"
            value={effectiveEnd}
            onChange={(e) => onCustomDateChange('end', e.target.value)}
            className="w-full sm:w-auto min-h-[42px] sm:min-h-0 px-2.5 py-1.5 text-sm sm:text-xs font-mono bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
        </div>
        <div className="col-span-2 sm:ml-auto text-left sm:text-right">
          <span className="block text-[11px] text-slate-500">Vendas no período</span>
          <span className="text-sm font-bold font-mono tabular-nums text-slate-900">
            {formatBRL(periodTotalSalesCents)}
          </span>
          <span className="text-xs text-slate-500 ml-1.5">
            ({periodTotalSalesCount} {periodTotalSalesCount === 1 ? 'venda' : 'vendas'})
          </span>
        </div>
      </div>
    </div>
  );
}
