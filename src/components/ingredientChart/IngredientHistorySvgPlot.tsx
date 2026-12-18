import { formatHistoryAxisDateBR, type ChartPricePoint } from '@/src/utils/ingredientAnalytics';
import { formatYAxisBRL, type IngredientChartGeometry } from '@/src/utils/ingredientChartGeometry';
import type { MeasureUnit } from '@/src/types/ledger';

interface IngredientHistorySvgPlotProps {
  geometry: IngredientChartGeometry;
  targetUnit: MeasureUnit;
  activePoint: ChartPricePoint | null;
  onSelectEntry: (entryId: string | null) => void;
}

/**
 * Área de plotagem SVG interativa com linha, gradiente, guias de eixo e pontos selecionáveis.
 */
export function IngredientHistorySvgPlot({
  geometry,
  targetUnit,
  activePoint,
  onSelectEntry,
}: IngredientHistorySvgPlotProps) {
  return (
    <div className="w-full overflow-x-auto">
      <svg
        viewBox={`0 0 ${geometry.width} ${geometry.height}`}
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

        {geometry.yTicks.map((tick, idx) => (
          <g key={idx}>
            <line
              x1={geometry.padLeft}
              y1={tick.y}
              x2={geometry.width - geometry.padRight}
              y2={tick.y}
              stroke="#e2e8f0"
              strokeDasharray="3 3"
            />
            <text
              x={geometry.padLeft - 8}
              y={tick.y + 4}
              textAnchor="end"
              className="fill-slate-500 text-[10px] font-mono tabular-nums"
            >
              {formatYAxisBRL(tick.val)}
            </text>
          </g>
        ))}

        {geometry.areaPath && <path d={geometry.areaPath} fill="url(#ingPriceAreaFill)" />}

        {geometry.coords.length > 1 && (
          <path
            d={geometry.linePath}
            fill="none"
            stroke="#0f172a"
            strokeWidth="2.25"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {geometry.coords.map((c, idx) => {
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
            idx === geometry.coords.length - 1 ||
            idx % geometry.labelStep === 0;

          return (
            <g
              key={c.point.entry.id}
              className="cursor-pointer"
              onClick={() => onSelectEntry(c.point.entry.id)}
            >
              <circle cx={c.x} cy={c.y} r="16" fill="transparent" />
              {isSelected && (
                <line
                  x1={c.x}
                  y1={geometry.padTop}
                  x2={c.x}
                  y2={geometry.padTop + geometry.plotH}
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
                  y={geometry.height - 10}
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
  );
}
