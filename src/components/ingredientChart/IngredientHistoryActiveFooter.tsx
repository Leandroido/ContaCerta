import {
  formatSignedPercentBR,
  formatUnitCostCentsBRL,
  type ChartPricePoint,
} from '@/src/utils/ingredientAnalytics';
import { formatChartQty } from '@/src/utils/ingredientChartGeometry';
import { formatBRL, formatDateBR } from '@/src/utils/ledger';

interface IngredientHistoryActiveFooterProps {
  activePoint: ChartPricePoint;
}

/**
 * Rodapé detalhado do ponto de compra atualmente selecionado no gráfico.
 */
export function IngredientHistoryActiveFooter({
  activePoint,
}: IngredientHistoryActiveFooterProps) {
  const deltaClass =
    (activePoint.deltaPercentVsPrev ?? 0) > 0.05
      ? 'text-red-700'
      : (activePoint.deltaPercentVsPrev ?? 0) < -0.05
        ? 'text-emerald-700'
        : 'text-slate-600';

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-slate-700">
        <span className="font-mono font-semibold text-slate-900">
          {formatDateBR(activePoint.entry.recordedDate)}
        </span>
        <span aria-hidden="true">·</span>
        <span className="font-mono tabular-nums font-semibold text-slate-900">
          {formatUnitCostCentsBRL(activePoint.normalizedUnitCostCents, activePoint.unitLabel)}
        </span>
        <span aria-hidden="true">·</span>
        <span className="font-mono tabular-nums text-slate-600">
          {formatChartQty(activePoint.entry.packageQuantity)} {activePoint.entry.unit} por{' '}
          {formatBRL(activePoint.entry.packagePriceCents)}
        </span>
      </div>
      <div className="flex items-center gap-2 text-slate-500">
        {activePoint.deltaPercentVsPrev !== null && (
          <span className={`font-mono tabular-nums font-semibold ${deltaClass}`}>
            {formatSignedPercentBR(activePoint.deltaPercentVsPrev)} vs compra anterior
          </span>
        )}
        {activePoint.entry.notes && (
          <span className="text-slate-600 truncate max-w-[220px]">
            · {activePoint.entry.notes}
          </span>
        )}
      </div>
    </div>
  );
}
