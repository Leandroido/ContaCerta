/**
 * Filtragem temporal e cálculo de variação entre extremos da série de preços de ingredientes.
 */
import type { IngredientPriceHistoryEntry } from '@/src/types/ledger';
import type {
  ChartPricePoint,
  IngredientHistoryChartMode,
} from '@/src/utils/ingredients/ingredientAnalyticsTypes';
import { getIngredientHistoryPeriodRange } from '@/src/utils/ingredients/ingredientDateFormatters';

/** Filtra e ordena cronologicamente os registros de preço conforme o modo de janela selecionado. */
export function resolveScopedChartEntries(
  entries: IngredientPriceHistoryEntry[],
  options: {
    mode: IngredientHistoryChartMode;
    customStartDate?: string;
    customEndDate?: string;
    todayIso: string;
    lastPurchasesLimit?: number;
  }
): {
  chronological: IngredientPriceHistoryEntry[];
  periodStartDate: string | null;
  periodEndDate: string | null;
} {
  const limit = Math.max(1, options.lastPurchasesLimit ?? 6);
  const sortedNewestFirst = [...entries].sort(
    (a, b) => b.recordedDate.localeCompare(a.recordedDate) || b.createdAtMs - a.createdAtMs
  );

  let periodStartDate: string | null = null;
  let periodEndDate: string | null = null;
  let scopedNewestFirst: IngredientPriceHistoryEntry[];

  if (options.mode === 'last6') {
    scopedNewestFirst = sortedNewestFirst.slice(0, limit);
  } else if (options.mode === 'all') {
    scopedNewestFirst = sortedNewestFirst;
  } else if (options.mode === 'custom') {
    const rawStart = options.customStartDate?.trim() || '';
    const rawEnd = options.customEndDate?.trim() || '';
    if (rawStart && rawEnd && rawStart > rawEnd) {
      periodStartDate = rawEnd;
      periodEndDate = rawStart;
    } else {
      periodStartDate = rawStart || null;
      periodEndDate = rawEnd || null;
    }
    scopedNewestFirst = sortedNewestFirst.filter((entry) => {
      if (periodStartDate && entry.recordedDate < periodStartDate) return false;
      if (periodEndDate && entry.recordedDate > periodEndDate) return false;
      return true;
    });
  } else {
    const range = getIngredientHistoryPeriodRange(options.mode, options.todayIso);
    periodStartDate = range.startDate;
    periodEndDate = range.endDate;
    scopedNewestFirst = sortedNewestFirst.filter(
      (entry) => entry.recordedDate >= range.startDate && entry.recordedDate <= range.endDate
    );
  }

  return {
    chronological: [...scopedNewestFirst].reverse(),
    periodStartDate,
    periodEndDate,
  };
}

/** Calcula a variação absoluta (centavos) e percentual entre dois pontos compatíveis. */
export function computePointDelta(
  prevPoint: ChartPricePoint | null,
  nextCostCents: number,
  unitLabel: string
): { deltaPercent: number | null; deltaCents: number | null } {
  if (!prevPoint || prevPoint.unitLabel !== unitLabel) {
    return { deltaPercent: null, deltaCents: null };
  }
  const deltaCents = Math.round((nextCostCents - prevPoint.normalizedUnitCostCents) * 100) / 100;
  const deltaPercent =
    prevPoint.normalizedUnitCostCents > 0
      ? ((nextCostCents - prevPoint.normalizedUnitCostCents) / prevPoint.normalizedUnitCostCents) * 100
      : null;
  return { deltaPercent, deltaCents };
}
