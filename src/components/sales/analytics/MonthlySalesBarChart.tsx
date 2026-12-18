import { BarChart3 } from 'lucide-react';
import { formatBRL } from '@/src/utils/ledger';
import type { MonthlySalesPoint, PeriodPreset } from '@/src/utils/salesAnalytics';

interface MonthlySalesBarChartProps {
  preset: PeriodPreset;
  monthlySales: MonthlySalesPoint[];
  periodTotalSalesCount: number;
  inspectedSalesMonth: MonthlySalesPoint | null;
  onSelectMonth: (monthKey: string) => void;
}

/**
 * Gráfico de barras verticais das vendas por mês com inspeção interativa ao toque/hover.
 */
export function MonthlySalesBarChart({
  preset,
  monthlySales,
  periodTotalSalesCount,
  inspectedSalesMonth,
  onSelectMonth,
}: MonthlySalesBarChartProps) {
  const maxMonthlyCents = Math.max(100, ...monthlySales.map((m) => m.totalCents));
  const subtitle = preset === '12m' ? 'Últimos 12 meses' : preset === 'current_month' ? 'Mês atual' : 'Período escolhido';
  const minWidthStyle = monthlySales.length > 8 ? { minWidth: `${monthlySales.length * 42}px` } : undefined;

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col justify-between space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-slate-700 shrink-0" />
            <h3 className="text-sm font-semibold text-slate-900">Vendas por Mês</h3>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">{subtitle} · toque em um mês para detalhar</p>
        </div>
        {inspectedSalesMonth && (
          <div className="text-right">
            <span className="block text-[11px] text-slate-500">{inspectedSalesMonth.fullLabel}</span>
            <span className="text-sm font-bold font-mono tabular-nums text-slate-900">
              {formatBRL(inspectedSalesMonth.totalCents)}
            </span>
            <span className="text-[11px] text-slate-500 ml-1">({inspectedSalesMonth.salesCount})</span>
          </div>
        )}
      </div>

      {periodTotalSalesCount === 0 ? (
        <div className="h-44 flex items-center justify-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-lg">
          Nenhuma venda ativa no período selecionado.
        </div>
      ) : (
        <div className="overflow-x-auto pb-1">
          <div className="flex items-end gap-1.5 sm:gap-2 h-44 pt-4 px-1 border-b border-slate-200" style={minWidthStyle}>
            {monthlySales.map((point) => {
              const pct = point.totalCents > 0 ? Math.max(4, Math.round((point.totalCents / maxMonthlyCents) * 100)) : 0;
              const isActive = inspectedSalesMonth?.monthKey === point.monthKey;
              return (
                <button
                  key={point.monthKey}
                  type="button"
                  onClick={() => onSelectMonth(point.monthKey)}
                  onMouseEnter={() => onSelectMonth(point.monthKey)}
                  aria-label={`${point.fullLabel}: ${formatBRL(point.totalCents)}`}
                  className="flex-1 min-w-[30px] h-full flex flex-col justify-end items-center group focus:outline-none"
                >
                  <div className="w-full flex-1 flex items-end justify-center px-0.5">
                    <div
                      className={`w-full max-w-[34px] rounded-t transition-colors ${
                        point.totalCents === 0 ? 'bg-slate-100 h-1' : isActive ? 'bg-slate-900' : 'bg-slate-700/80 group-hover:bg-slate-900'
                      }`}
                      style={point.totalCents > 0 ? { height: `${pct}%` } : undefined}
                    />
                  </div>
                </button>
              );
            })}
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2 px-1 pt-1.5" style={minWidthStyle}>
            {monthlySales.map((point) => (
              <span
                key={point.monthKey}
                className={`flex-1 min-w-[30px] text-center text-[10px] font-mono truncate ${
                  inspectedSalesMonth?.monthKey === point.monthKey ? 'font-bold text-slate-900' : 'text-slate-500'
                }`}
              >
                {point.label}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
