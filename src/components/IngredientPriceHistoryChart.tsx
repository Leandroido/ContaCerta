import { useEffect, useMemo, useState } from 'react';
import {
  buildIngredientPriceChartSeries,
  getSuggestedCustomStartDate,
  type IngredientHistoryChartMode,
} from '@/src/utils/ingredientAnalytics';
import { computeIngredientChartGeometry } from '@/src/utils/ingredientChartGeometry';
import { getTodayISODate, type CustomUnitConversionSpec } from '@/src/utils/ledger';
import type { IngredientPriceHistoryEntry, MeasureUnit } from '@/src/types/ledger';
import { IngredientHistoryFilters } from '@/src/components/ingredientChart/IngredientHistoryFilters';
import { IngredientHistoryKpis } from '@/src/components/ingredientChart/IngredientHistoryKpis';
import { IngredientHistorySvgPlot } from '@/src/components/ingredientChart/IngredientHistorySvgPlot';
import { IngredientHistoryActiveFooter } from '@/src/components/ingredientChart/IngredientHistoryActiveFooter';

interface IngredientPriceHistoryChartProps {
  entries: IngredientPriceHistoryEntry[];
  targetUnit: MeasureUnit;
  customUnits?: ReadonlyArray<CustomUnitConversionSpec>;
  selectedEntryId: string | null;
  onSelectEntry: (entryId: string | null) => void;
}

/**
 * Gráfico de evolução de custo normalizado de um ingrediente ao longo do tempo.
 * Considera conversões métricas e fatores de conversão cadastrados na empresa.
 */
export function IngredientPriceHistoryChart({
  entries,
  targetUnit,
  customUnits = [],
  selectedEntryId,
  onSelectEntry,
}: IngredientPriceHistoryChartProps) {
  const todayIso = getTodayISODate();
  const [mode, setMode] = useState<IngredientHistoryChartMode>('last6');
  const [customStartDate, setCustomStartDate] = useState<string>(() =>
    getSuggestedCustomStartDate(todayIso)
  );
  const [customEndDate, setCustomEndDate] = useState<string>(todayIso);

  const series = useMemo(
    () =>
      buildIngredientPriceChartSeries(entries, targetUnit, {
        mode,
        customStartDate,
        customEndDate,
        todayIso,
        lastPurchasesLimit: 6,
        customUnits,
      }),
    [entries, targetUnit, mode, customStartDate, customEndDate, todayIso, customUnits]
  );

  // Mantém o ponto ativo sincronizado com o mais recente caso o filtro oculte a seleção atual.
  useEffect(() => {
    if (series.points.length === 0) {
      if (selectedEntryId !== null) onSelectEntry(null);
      return;
    }
    const stillVisible = selectedEntryId
      ? series.points.some((p) => p.entry.id === selectedEntryId)
      : false;
    if (!stillVisible) {
      onSelectEntry(series.points[series.points.length - 1].entry.id);
    }
  }, [series.points, selectedEntryId, onSelectEntry]);

  const activePoint = useMemo(() => {
    if (series.points.length === 0) return null;
    return (
      series.points.find((p) => p.entry.id === selectedEntryId) ??
      series.points[series.points.length - 1]
    );
  }, [series.points, selectedEntryId]);

  const svgGeometry = useMemo(
    () => computeIngredientChartGeometry(series.points),
    [series.points]
  );

  return (
    <section className="space-y-3 border border-slate-200 rounded-xl p-3.5 sm:p-4 bg-slate-50/60">
      <IngredientHistoryFilters
        targetUnit={targetUnit}
        pointsCount={series.points.length}
        mode={mode}
        onModeChange={setMode}
        customStartDate={customStartDate}
        onCustomStartDateChange={setCustomStartDate}
        customEndDate={customEndDate}
        onCustomEndDateChange={setCustomEndDate}
      />

      {series.points.length > 0 && (
        <IngredientHistoryKpis series={series} targetUnit={targetUnit} />
      )}

      {!svgGeometry ? (
        <div className="bg-white border border-dashed border-slate-200 rounded-lg py-8 px-4 text-center text-xs text-slate-500">
          Nenhuma compra encontrada no período selecionado para exibir no gráfico.
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-lg p-3 space-y-2.5">
          <IngredientHistorySvgPlot
            geometry={svgGeometry}
            targetUnit={targetUnit}
            activePoint={activePoint}
            onSelectEntry={onSelectEntry}
          />
          {activePoint && <IngredientHistoryActiveFooter activePoint={activePoint} />}
        </div>
      )}
    </section>
  );
}
