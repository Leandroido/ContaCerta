import { Package } from 'lucide-react';
import { formatBRL, formatDateBR } from '@/src/utils/ledger';
import { formatQuantityBR, type ItemQuantityPoint } from '@/src/utils/salesAnalytics';

interface ItemRevenueBreakdownChartProps {
  itemChartScope: 'current_month' | 'period';
  setItemChartScope: (scope: 'current_month' | 'period') => void;
  currentMonthRange: { startDate: string; endDate: string };
  effectiveStart: string;
  effectiveEnd: string;
  itemRevenues: ItemQuantityPoint[];
}

/**
 * Gráfico de barras horizontais com o faturamento dos 10 itens mais vendidos no escopo escolhido.
 */
export function ItemRevenueBreakdownChart({
  itemChartScope,
  setItemChartScope,
  currentMonthRange,
  effectiveStart,
  effectiveEnd,
  itemRevenues,
}: ItemRevenueBreakdownChartProps) {
  const visibleItems = itemRevenues.slice(0, 10);
  const maxItemCents = Math.max(100, ...visibleItems.map((i) => i.totalCents));

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col justify-between space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <Package className="w-4 h-4 text-slate-700 shrink-0" />
            <h3 className="text-sm font-semibold text-slate-900">Total por Item Vendido</h3>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            {itemChartScope === 'current_month'
              ? `Mês atual (${formatDateBR(currentMonthRange.startDate)} a ${formatDateBR(currentMonthRange.endDate)})`
              : `Período escolhido (${formatDateBR(effectiveStart)} a ${formatDateBR(effectiveEnd)})`}
          </p>
        </div>

        <div className="inline-flex items-center p-0.5 bg-slate-100 rounded-lg shrink-0">
          <button
            type="button"
            onClick={() => setItemChartScope('current_month')}
            className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap ${
              itemChartScope === 'current_month' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Mês atual
          </button>
          <button
            type="button"
            onClick={() => setItemChartScope('period')}
            className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap ${
              itemChartScope === 'period' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Período
          </button>
        </div>
      </div>

      {visibleItems.length === 0 ? (
        <div className="h-44 flex items-center justify-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-lg">
          Nenhum item vendido no intervalo selecionado.
        </div>
      ) : (
        <div className="space-y-2.5">
          {visibleItems.map((item) => {
            const widthPct = item.totalCents > 0 ? Math.max(4, Math.round((item.totalCents / maxItemCents) * 100)) : 0;
            return (
              <div key={item.key} className="space-y-1">
                <div className="flex items-baseline justify-between gap-2 text-xs">
                  <span className="font-medium text-slate-800 truncate">{item.name}</span>
                  <span className="font-mono tabular-nums text-slate-700 shrink-0">
                    <strong className="text-slate-900">{formatBRL(item.totalCents)}</strong>
                    <span className="text-slate-400 mx-1">·</span>
                    {formatQuantityBR(item.totalQuantity)} {item.unit}
                  </span>
                </div>
                <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                  <div className="h-full bg-emerald-600 rounded-full transition-all" style={{ width: `${widthPct}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
