import {
  formatSignedPercentBR,
  formatUnitCostCentsBRL,
  type IngredientPriceChartSeries,
} from '@/src/utils/ingredientAnalytics';
import type { MeasureUnit } from '@/src/types/ledger';

interface IngredientHistoryKpisProps {
  series: IngredientPriceChartSeries;
  targetUnit: MeasureUnit;
}

/**
 * Cartões de resumo (mais recente, menor, maior e variação) do período selecionado no gráfico.
 */
export function IngredientHistoryKpis({ series, targetUnit }: IngredientHistoryKpisProps) {
  const variationClass =
    series.periodVariationPercent === null || Math.abs(series.periodVariationPercent) < 0.05
      ? 'text-slate-700'
      : series.periodVariationPercent > 0
        ? 'text-red-700'
        : 'text-emerald-700';

  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
      <div className="bg-white border border-slate-200 rounded-lg px-2.5 py-2">
        <span className="block text-[11px] text-slate-500">Mais recente</span>
        <span className="text-xs sm:text-sm font-mono tabular-nums font-semibold text-slate-900">
          {series.latestCostCents !== null
            ? formatUnitCostCentsBRL(series.latestCostCents, targetUnit)
            : '—'}
        </span>
      </div>
      <div className="bg-white border border-slate-200 rounded-lg px-2.5 py-2">
        <span className="block text-[11px] text-slate-500">Menor no recorte</span>
        <span className="text-xs sm:text-sm font-mono tabular-nums font-semibold text-emerald-700">
          {series.minCostCents !== null
            ? formatUnitCostCentsBRL(series.minCostCents, targetUnit)
            : '—'}
        </span>
      </div>
      <div className="bg-white border border-slate-200 rounded-lg px-2.5 py-2">
        <span className="block text-[11px] text-slate-500">Maior no recorte</span>
        <span className="text-xs sm:text-sm font-mono tabular-nums font-semibold text-slate-900">
          {series.maxCostCents !== null
            ? formatUnitCostCentsBRL(series.maxCostCents, targetUnit)
            : '—'}
        </span>
      </div>
      <div className="bg-white border border-slate-200 rounded-lg px-2.5 py-2">
        <span className="block text-[11px] text-slate-500">Variação no recorte</span>
        <span className={`text-xs sm:text-sm font-mono tabular-nums font-semibold ${variationClass}`}>
          {formatSignedPercentBR(series.periodVariationPercent)}
        </span>
      </div>
    </div>
  );
}
