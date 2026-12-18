import { describe, expect, it } from 'vitest';
import {
  buildIngredientPriceChartSeries,
  computeNormalizedUnitCostCents,
} from '@/src/utils/ingredients/ingredientPriceSeries';
import type { IngredientPriceHistoryEntry } from '@/src/types/ledger';

describe('ingredientPriceSeries', () => {
  it('normaliza custo entre unidades compatíveis e rejeita entradas inválidas', () => {
    expect(computeNormalizedUnitCostCents(2000, 500, 'g', 'kg')).toBe(4000);
    expect(computeNormalizedUnitCostCents(-10, 1, 'kg', 'kg')).toBeNull();
    expect(computeNormalizedUnitCostCents(100, 0, 'kg', 'kg')).toBeNull();
    expect(computeNormalizedUnitCostCents(100, 1, 'kg', 'lt')).toBeNull();
  });

  it('monta série vazia e série completa com estatísticas e variação', () => {
    expect(buildIngredientPriceChartSeries([], 'kg', { mode: 'all', todayIso: '2026-05-01' }).minCostCents).toBeNull();

    const entries: IngredientPriceHistoryEntry[] = [
      {
        id: '1', ownerId: 'u1', ingredientId: 'i1', ingredientNameSnapshot: 'Farinha',
        unit: 'g', packageQuantity: 500, packagePriceCents: 500, recordedDate: '2026-01-10', notes: '', createdAtMs: 1,
      },
      {
        id: '2', ownerId: 'u1', ingredientId: 'i1', ingredientNameSnapshot: 'Farinha',
        unit: 'kg', packageQuantity: 1, packagePriceCents: 1500, recordedDate: '2026-02-10', notes: '', createdAtMs: 2,
      },
    ];
    const series = buildIngredientPriceChartSeries(entries, 'kg', { mode: 'all', todayIso: '2026-05-01' });
    expect(series.minCostCents).toBe(1000);
    expect(series.maxCostCents).toBe(1500);
    expect(series.avgCostCents).toBe(1250);
    expect(series.latestCostCents).toBe(1500);
    expect(series.periodVariationCents).toBe(500);
    expect(series.periodVariationPercent).toBe(50);
  });
});
