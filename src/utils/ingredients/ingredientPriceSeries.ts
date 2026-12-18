/**
 * Cálculo de custo unitário normalizado e montagem da série completa do gráfico de ingredientes.
 */
import { convertQuantityBetweenUnits, type CustomUnitConversionSpec } from '@/src/utils/unitConversion';
import type { IngredientPriceHistoryEntry, MeasureUnit } from '@/src/types/ledger';
import type {
  ChartPricePoint,
  IngredientHistoryChartMode,
  IngredientPriceChartSeries,
} from '@/src/utils/ingredients/ingredientAnalyticsTypes';
import { computePointDelta, resolveScopedChartEntries } from '@/src/utils/ingredients/ingredientSeriesScope';

/** Normaliza o custo unitário em centavos para a unidade-alvo considerando conversões da empresa. */
export function computeNormalizedUnitCostCents(
  packagePriceCents: number,
  packageQuantity: number,
  entryUnit: MeasureUnit,
  targetUnit: MeasureUnit,
  customUnits: ReadonlyArray<CustomUnitConversionSpec> = []
): number | null {
  if (!Number.isFinite(packagePriceCents) || packagePriceCents < 0) return null;
  if (!Number.isFinite(packageQuantity) || packageQuantity <= 0) return null;

  const convertedQty = convertQuantityBetweenUnits(packageQuantity, entryUnit, targetUnit, customUnits);
  if (convertedQty === null || convertedQty <= 0) return null;

  return Math.round((packagePriceCents / convertedQty) * 100) / 100;
}

/** Constrói a série histórica normalizada com estatísticas mín/máx/média e variação no recorte. */
export function buildIngredientPriceChartSeries(
  entries: IngredientPriceHistoryEntry[],
  targetUnit: MeasureUnit,
  options: {
    mode: IngredientHistoryChartMode;
    customStartDate?: string;
    customEndDate?: string;
    todayIso: string;
    lastPurchasesLimit?: number;
    customUnits?: ReadonlyArray<CustomUnitConversionSpec>;
  }
): IngredientPriceChartSeries {
  const customUnits = options.customUnits ?? [];
  const { chronological, periodStartDate, periodEndDate } = resolveScopedChartEntries(entries, options);

  const points: ChartPricePoint[] = [];
  for (const entry of chronological) {
    const normalizedToTarget = computeNormalizedUnitCostCents(
      entry.packagePriceCents, entry.packageQuantity, entry.unit, targetUnit, customUnits
    );
    const fallbackCost =
      entry.packageQuantity > 0
        ? Math.round((entry.packagePriceCents / entry.packageQuantity) * 100) / 100
        : 0;
    const normalizedUnitCostCents = normalizedToTarget ?? fallbackCost;
    const unitLabel = normalizedToTarget !== null ? targetUnit : entry.unit;
    const prevPoint = points.length > 0 ? points[points.length - 1] : null;
    const { deltaPercent, deltaCents } = computePointDelta(prevPoint, normalizedUnitCostCents, unitLabel);

    points.push({
      entry,
      normalizedUnitCostCents,
      unitLabel,
      deltaPercentVsPrev: deltaPercent,
      deltaCentsVsPrev: deltaCents,
    });
  }

  if (points.length === 0) {
    return {
      points: [], targetUnit, totalMatchingEntries: 0, periodStartDate, periodEndDate,
      minCostCents: null, maxCostCents: null, avgCostCents: null, latestCostCents: null,
      periodVariationPercent: null, periodVariationCents: null,
    };
  }

  const costs = points.map((p) => p.normalizedUnitCostCents);
  const firstPoint = points[0];
  const lastPoint = points[points.length - 1];
  const variation =
    points.length >= 2
      ? computePointDelta(firstPoint, lastPoint.normalizedUnitCostCents, lastPoint.unitLabel)
      : { deltaPercent: null, deltaCents: null };

  return {
    points,
    targetUnit,
    totalMatchingEntries: points.length,
    periodStartDate,
    periodEndDate,
    minCostCents: Math.min(...costs),
    maxCostCents: Math.max(...costs),
    avgCostCents: Math.round((costs.reduce((sum, c) => sum + c, 0) / costs.length) * 100) / 100,
    latestCostCents: lastPoint.normalizedUnitCostCents,
    periodVariationPercent: variation.deltaPercent,
    periodVariationCents: variation.deltaCents,
  };
}
