/**
 * Funções puras de geometria e formatação para o gráfico SVG de evolução de preço de ingredientes.
 */
import type { ChartPricePoint } from '@/src/utils/ingredientAnalytics';

/** Ponto plotado no sistema de coordenadas do SVG. */
export interface IngredientChartCoord {
  x: number;
  y: number;
  point: ChartPricePoint;
}

/** Marcação horizontal do eixo Y do gráfico. */
export interface IngredientChartYTick {
  val: number;
  y: number;
}

/** Geometria completa calculada para renderização do gráfico SVG. */
export interface IngredientChartGeometry {
  width: number;
  height: number;
  padLeft: number;
  padRight: number;
  padTop: number;
  padBottom: number;
  plotH: number;
  coords: IngredientChartCoord[];
  linePath: string;
  areaPath: string;
  yTicks: IngredientChartYTick[];
  labelStep: number;
}

/** Formata quantidade numérica trocando ponto decimal por vírgula. */
export function formatChartQty(qty: number): string {
  return String(qty).replace('.', ',');
}

/** Formata rótulo monetário do eixo Y com até 4 casas para custos abaixo de R$ 1,00. */
export function formatYAxisBRL(costCents: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: costCents > 0 && costCents < 100 ? 4 : 2,
  }).format(costCents / 100);
}

/** Calcula dimensões, coordenadas, caminhos SVG e marcações de eixo para a série de preços. */
export function computeIngredientChartGeometry(
  points: ReadonlyArray<ChartPricePoint>
): IngredientChartGeometry | null {
  if (points.length === 0) return null;

  const width = 640, height = 210, padLeft = 72, padRight = 24, padTop = 18, padBottom = 34;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const values = points.map((p) => p.normalizedUnitCostCents);
  const rawMin = Math.min(...values);
  const rawMax = Math.max(...values);
  const span = rawMax - rawMin;
  const minVal = span === 0 ? Math.max(0, rawMin * 0.85) : Math.max(0, rawMin - span * 0.14);
  const maxVal = span === 0 ? (rawMax === 0 ? 100 : rawMax * 1.15) : rawMax + span * 0.14;
  const effectiveSpan = Math.max(1, maxVal - minVal);

  const coords: IngredientChartCoord[] = points.map((point, idx) => ({
    x: points.length === 1 ? padLeft + plotW / 2 : padLeft + (idx / (points.length - 1)) * plotW,
    y: padTop + plotH - ((point.normalizedUnitCostCents - minVal) / effectiveSpan) * plotH,
    point,
  }));

  const linePath = coords
    .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ');
  const baseLineY = (padTop + plotH).toFixed(1);
  const areaPath =
    coords.length > 1
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${baseLineY} L ${coords[0].x.toFixed(1)} ${baseLineY} Z`
      : '';
  const yTicks: IngredientChartYTick[] = [0, 0.5, 1].map((t) => ({
    val: minVal + t * effectiveSpan,
    y: padTop + plotH - t * plotH,
  }));
  const labelStep = points.length <= 7 ? 1 : Math.ceil(points.length / 7);

  return { width, height, padLeft, padRight, padTop, padBottom, plotH, coords, linePath, areaPath, yTicks, labelStep };
}
