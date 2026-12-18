import { describe, expect, it } from 'vitest';
import {
  computeIngredientChartGeometry,
  formatChartQty,
  formatYAxisBRL,
} from '@/src/utils/ingredientChartGeometry';
import type { ChartPricePoint } from '@/src/utils/ingredientAnalytics';

function makePoint(id: string, costCents: number): ChartPricePoint {
  return {
    entry: {
      id,
      ownerId: 'u1',
      ingredientId: 'ing-1',
      ingredientNameSnapshot: 'Farinha',
      packageQuantity: 1,
      unit: 'kg',
      packagePriceCents: costCents,
      recordedDate: '2026-01-10',
      notes: '',
      createdAtMs: 1,
    },
    normalizedUnitCostCents: costCents,
    unitLabel: 'kg',
    deltaCentsVsPrev: null,
    deltaPercentVsPrev: null,
  };
}

describe('ingredientChartGeometry', () => {
  it('retorna null quando não há pontos', () => {
    expect(computeIngredientChartGeometry([])).toBeNull();
  });

  it('centraliza ponto único sem gerar área preenchida', () => {
    const geo = computeIngredientChartGeometry([makePoint('p1', 1000)]);
    expect(geo).not.toBeNull();
    expect(geo?.coords).toHaveLength(1);
    expect(geo?.areaPath).toBe('');
    expect(geo?.coords[0].x).toBe(geo!.padLeft + (geo!.width - geo!.padLeft - geo!.padRight) / 2);
  });

  it('gera linePath, areaPath, yTicks e labelStep para múltiplos pontos', () => {
    const points = Array.from({ length: 10 }, (_, idx) => makePoint(`p${idx}`, 500 + idx * 100));
    const geo = computeIngredientChartGeometry(points);
    expect(geo?.coords).toHaveLength(10);
    expect(geo?.linePath.startsWith('M ')).toBe(true);
    expect(geo?.areaPath.endsWith('Z')).toBe(true);
    expect(geo?.yTicks).toHaveLength(3);
    expect(geo?.labelStep).toBe(2);
  });

  it('formata quantidade e valores monetários do eixo Y', () => {
    expect(formatChartQty(1.5)).toBe('1,5');
    expect(formatYAxisBRL(50)).toContain('0,50');
    expect(formatYAxisBRL(1250)).toContain('12,50');
  });
});
