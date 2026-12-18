import type { IngredientHistoryChartMode } from '@/src/utils/ingredientAnalytics';
import type { MeasureUnit } from '@/src/types/ledger';

const CHART_MODES: Array<{ id: IngredientHistoryChartMode; label: string }> = [
  { id: 'last6', label: 'Últimas 6 compras' },
  { id: '3m', label: '3 meses' },
  { id: '6m', label: '6 meses' },
  { id: '12m', label: '12 meses' },
  { id: 'all', label: 'Todo período' },
  { id: 'custom', label: 'Personalizado' },
];

interface IngredientHistoryFiltersProps {
  targetUnit: MeasureUnit;
  pointsCount: number;
  mode: IngredientHistoryChartMode;
  onModeChange: (mode: IngredientHistoryChartMode) => void;
  customStartDate: string;
  onCustomStartDateChange: (value: string) => void;
  customEndDate: string;
  onCustomEndDateChange: (value: string) => void;
}

/**
 * Cabeçalho e controles de filtro de período do gráfico de evolução de custo do ingrediente.
 */
export function IngredientHistoryFilters({
  targetUnit,
  pointsCount,
  mode,
  onModeChange,
  customStartDate,
  onCustomStartDateChange,
  customEndDate,
  onCustomEndDateChange,
}: IngredientHistoryFiltersProps) {
  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-xs font-semibold text-slate-900">
            Evolução do custo por {targetUnit}
          </h3>
          <p className="text-[11px] text-slate-500">
            {mode === 'last6'
              ? `Exibindo até as 6 compras mais recentes (${pointsCount} ${pointsCount === 1 ? 'registro' : 'registros'})`
              : `${pointsCount} ${pointsCount === 1 ? 'registro no período' : 'registros no período'}`}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
        {CHART_MODES.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onModeChange(item.id)}
            className={`min-h-[34px] sm:min-h-0 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              mode === item.id
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {mode === 'custom' && (
        <div className="grid grid-cols-2 gap-2.5 pt-0.5">
          <div>
            <label className="block text-[11px] text-slate-600 mb-1">Data inicial</label>
            <input
              type="date"
              value={customStartDate}
              onChange={(e) => onCustomStartDateChange(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-600 mb-1">Data final</label>
            <input
              type="date"
              value={customEndDate}
              onChange={(e) => onCustomEndDateChange(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>
        </div>
      )}
    </div>
  );
}
