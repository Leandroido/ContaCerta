import { describe, expect, it } from 'vitest';
import {
  computePointDelta,
  resolveScopedChartEntries,
} from '@/src/utils/ingredients/ingredientSeriesScope';
import type { IngredientPriceHistoryEntry } from '@/src/types/ledger';
import type { ChartPricePoint } from '@/src/utils/ingredients/ingredientAnalyticsTypes';

function entry(id: string, recordedDate: string): IngredientPriceHistoryEntry {
  return {
    id, ownerId: 'u1', ingredientId: 'i1', ingredientNameSnapshot: 'Farinha',
    unit: 'kg', packageQuantity: 1, packagePriceCents: 1000, recordedDate, notes: '', createdAtMs: 1,
  };
}

describe('ingredientSeriesScope', () => {
  it('inverte intervalo personalizado quando data inicial é maior que final', () => {
    const res = resolveScopedChartEntries(
      [entry('a', '2026-01-05'), entry('b', '2026-02-10'), entry('c', '2026-03-20')],
      { mode: 'custom', customStartDate: '2026-03-01', customEndDate: '2026-01-10', todayIso: '2026-04-01' }
    );
    expect(res.periodStartDate).toBe('2026-01-10');
    expect(res.periodEndDate).toBe('2026-03-01');
    expect(res.chronological.map((e) => e.id)).toEqual(['b']);
  });

  it('limita last6 em ordem cronológica e calcula delta entre pontos compatíveis', () => {
    const list = Array.from({ length: 8 }, (_, idx) => entry(`e${idx}`, `2026-01-0${idx + 1}`));
    const res = resolveScopedChartEntries(list, { mode: 'last6', todayIso: '2026-02-01' });
    expect(res.chronological.map((e) => e.id)).toEqual(['e2', 'e3', 'e4', 'e5', 'e6', 'e7']);

    const prev: ChartPricePoint = {
      entry: list[0], normalizedUnitCostCents: 1000, unitLabel: 'kg',
      deltaPercentVsPrev: null, deltaCentsVsPrev: null,
    };
    expect(computePointDelta(prev, 1250, 'kg')).toEqual({ deltaPercent: 25, deltaCents: 250 });
    expect(computePointDelta(prev, 1250, 'un')).toEqual({ deltaPercent: null, deltaCents: null });
  });
});
