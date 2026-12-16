import { useEffect, useMemo, useState } from 'react';
import {
  buildIngredientPriceChartSeries,
  formatHistoryAxisDateBR,
  formatSignedPercentBR,
  formatUnitCostCentsBRL,
  getSuggestedCustomStartDate,
  type IngredientHistoryChartMode,
} from '@/src/utils/ingredientAnalytics';
import { formatBRL, formatDateBR, getTodayISODate, type CustomUnitConversionSpec } from '@/src/utils/ledger';
import type { IngredientPriceHistoryEntry, MeasureUnit } from '@/src/types/ledger';

interface IngredientPriceHistoryChartProps {
  entries: IngredientPriceHistoryEntry[];
  targetUnit: MeasureUnit;
  customUnits?: ReadonlyArray<CustomUnitConversionSpec>;
  selectedEntryId: string | null;
  onSelectEntry: (entryId: string | null) => void;
}

const CHART_MODES: Array<{ id: IngredientHistoryChartMode; label: string }> = [
  { id: 'last6', label: 'Últimas 6 compras' },
  { id: '3m', label: '3 meses' },
  { id: '6m', label: '6 meses' },
  { id: '12m', label: '12 meses' },
  { id: 'all', label: 'Todo período' },
  { id: 'custom', label: 'Personalizado' },
];

function formatQty(qty: number): string {
  return String(qty).replace('.', ',');
}

function formatYAxisBRL(costCents: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: costCents > 0 && costCents < 100 ? 4 : 2,
  }).format(costCents / 100);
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
  const [customStartDate, setCustomStartDate] = useState<string>(() => getSuggestedCustomStartDate(todayIso));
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

  // Keep active point synced with latest point if none selected or filtered out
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

  const svgGeometry = useMemo(() => {
    const points = series.points;
    if (points.length === 0) return null;

    const width = 640;
    const height = 210;
    const padLeft = 72;
    const padRight = 24;
    const padTop = 18;
    const padBottom = 34;
    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;

    const values = points.map((p) => p.normalizedUnitCostCents);
    const rawMin = Math.min(...values);
    const rawMax = Math.max(...values);
    const span = rawMax - rawMin;
    const minVal = span === 0 ? Math.max(0, rawMin * 0.85) : Math.max(0, rawMin - span * 0.14);
    const maxVal = span === 0 ? (rawMax === 0 ? 100 : rawMax * 1.15) : rawMax + span * 0.14;
    const effectiveSpan = Math.max(1, maxVal - minVal);

    const coords = points.map((p, idx) => {
      const x =
        points.length === 1
          ? padLeft + plotW / 2
          : padLeft + (idx / (points.length - 1)) * plotW;
      const ratio = (p.normalizedUnitCostCents - minVal) / effectiveSpan;
      const y = padTop + plotH - ratio * plotH;
      return { x, y, point: p };
    });

    const linePath = coords
      .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
      .join(' ');
    const areaPath =
      coords.length > 1
        ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`
        : '';

    const yTicks = [0, 0.5, 1].map((t) => {
      const val = minVal + t * effectiveSpan;
      const y = padTop + plotH - t * plotH;
      return { val, y };
    });

    // Limit X-axis labels cleanly when many points are shown
    const maxLabels = 7;
    const step = points.length <= maxLabels ? 1 : Math.ceil(points.length / maxLabels);

    return {
      width,
      height,
      padLeft,
      padRight,
      padTop,
      padBottom,
      plotH,
      coords,
      linePath,
      areaPath,
      yTicks,
      labelStep: step,
    };
  }, [series.points]);

  const variationClass =
    series.periodVariationPercent === null || Math.abs(series.periodVariationPercent) < 0.05
      ? 'text-slate-700'
      : series.periodVariationPercent > 0
        ? 'text-red-700'
        : 'text-emerald-700';

  return (
    <section className="space-y-3 border border-slate-200 rounded-xl p-3.5 sm:p-4 bg-slate-50/60">
      <div className="flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-semibold text-slate-900">
              Evolução do custo por {targetUnit}
            </h3>
            <p className="text-[11px] text-slate-500">
              {mode === 'last6'
                ? `Exibindo até as 6 compras mais recentes (${series.points.length} ${series.points.length === 1 ? 'registro' : 'registros'})`
                : `${series.points.length} ${series.points.length === 1 ? 'registro no período' : 'registros no período'}`}
            </p>
          </div>
        </div>

        {/* Period Filter Controls */}
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
          {CHART_MODES.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setMode(item.id)}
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
                onChange={(e) => setCustomStartDate(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-600 mb-1">Data final</label>
              <input
                type="date"
                value={customEndDate}
                onChange={(e) => setCustomEndDate(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
          </div>
        )}
      </div>

      {/* Period Summary KPIs */}
      {series.points.length > 0 && (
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
      )}

      {/* SVG Line + Area Chart */}
      {!svgGeometry ? (
        <div className="bg-white border border-dashed border-slate-200 rounded-lg py-8 px-4 text-center text-xs text-slate-500">
          Nenhuma compra encontrada no período selecionado para exibir no gráfico.
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-lg p-3 space-y-2.5">
          <div className="w-full overflow-x-auto">
            <svg
              viewBox={`0 0 ${svgGeometry.width} ${svgGeometry.height}`}
              role="img"
              aria-label={`Gráfico de evolução de preço por ${targetUnit}`}
              className="w-full min-w-[460px] h-auto select-none"
            >
              <defs>
                <linearGradient id="ingPriceAreaFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#0f172a" stopOpacity="0.14" />
                  <stop offset="100%" stopColor="#0f172a" stopOpacity="0.01" />
                </linearGradient>
              </defs>

              {svgGeometry.yTicks.map((tick, idx) => (
                <g key={idx}>
                  <line
                    x1={svgGeometry.padLeft}
                    y1={tick.y}
                    x2={svgGeometry.width - svgGeometry.padRight}
                    y2={tick.y}
                    stroke="#e2e8f0"
                    strokeDasharray="3 3"
                  />
                  <text
                    x={svgGeometry.padLeft - 8}
                    y={tick.y + 4}
                    textAnchor="end"
                    className="fill-slate-500 text-[10px] font-mono tabular-nums"
                  >
                    {formatYAxisBRL(tick.val)}
                  </text>
                </g>
              ))}

              {svgGeometry.areaPath && (
                <path d={svgGeometry.areaPath} fill="url(#ingPriceAreaFill)" />
              )}

              {svgGeometry.coords.length > 1 && (
                <path
                  d={svgGeometry.linePath}
                  fill="none"
                  stroke="#0f172a"
                  strokeWidth="2.25"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}

              {svgGeometry.coords.map((c, idx) => {
                const isSelected = activePoint?.entry.id === c.point.entry.id;
                const isUp = (c.point.deltaPercentVsPrev ?? 0) > 0.05;
                const isDown = (c.point.deltaPercentVsPrev ?? 0) < -0.05;
                const dotStroke = isSelected
                  ? '#0f172a'
                  : isUp
                    ? '#b91c1c'
                    : isDown
                      ? '#047857'
                      : '#334155';
                const showXAxisLabel =
                  idx === 0 ||
                  idx === svgGeometry.coords.length - 1 ||
                  idx % svgGeometry.labelStep === 0;

                return (
                  <g
                    key={c.point.entry.id}
                    className="cursor-pointer"
                    onClick={() => onSelectEntry(c.point.entry.id)}
                  >
                    {/* Invisible generous tap target */}
                    <circle cx={c.x} cy={c.y} r="16" fill="transparent" />
                    {isSelected && (
                      <line
                        x1={c.x}
                        y1={svgGeometry.padTop}
                        x2={c.x}
                        y2={svgGeometry.padTop + svgGeometry.plotH}
                        stroke="#94a3b8"
                        strokeDasharray="2 2"
                      />
                    )}
                    <circle
                      cx={c.x}
                      cy={c.y}
                      r={isSelected ? 5.5 : 4}
                      fill={isSelected ? '#0f172a' : '#ffffff'}
                      stroke={dotStroke}
                      strokeWidth={isSelected ? 2.5 : 2}
                    />
                    {showXAxisLabel && (
                      <text
                        x={c.x}
                        y={svgGeometry.height - 10}
                        textAnchor="middle"
                        className={`text-[10px] font-mono ${
                          isSelected ? 'fill-slate-900 font-semibold' : 'fill-slate-500'
                        }`}
                      >
                        {formatHistoryAxisDateBR(c.point.entry.recordedDate)}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>

          {activePoint && (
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
                  {formatQty(activePoint.entry.packageQuantity)} {activePoint.entry.unit} por{' '}
                  {formatBRL(activePoint.entry.packagePriceCents)}
                </span>
              </div>
              <div className="flex items-center gap-2 text-slate-500">
                {activePoint.deltaPercentVsPrev !== null && (
                  <span
                    className={`font-mono tabular-nums font-semibold ${
                      activePoint.deltaPercentVsPrev > 0.05
                        ? 'text-red-700'
                        : activePoint.deltaPercentVsPrev < -0.05
                          ? 'text-emerald-700'
                          : 'text-slate-600'
                    }`}
                  >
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
          )}
        </div>
      )}
    </section>
  );
}
