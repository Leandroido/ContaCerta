import { describe, expect, it } from 'vitest';
import {
  formatHistoryAxisDateBR,
  formatPurchaseSummaryPreview,
  formatSignedPercentBR,
  formatUnitCostCentsBRL,
  getIngredientHistoryPeriodRange,
  getSuggestedCustomStartDate,
  subtractMonthsISO,
} from '@/src/utils/ingredients/ingredientDateFormatters';

describe('ingredientDateFormatters', () => {
  it('subtrai meses respeitando o último dia de fevereiro', () => {
    expect(subtractMonthsISO('2026-03-31', 1)).toBe('2026-02-28');
    expect(getIngredientHistoryPeriodRange('3m', '2026-06-15')).toEqual({
      startDate: '2026-03-15',
      endDate: '2026-06-15',
    });
  });

  it('formata custos unitários, eixo X, percentuais e resumo da compra', () => {
    expect(formatUnitCostCentsBRL(50, 'g')).toContain('0,50');
    expect(formatUnitCostCentsBRL(50, 'g')).toContain('/g');
    expect(formatHistoryAxisDateBR('2026-05-09')).toBe('09/05');
    expect(getSuggestedCustomStartDate('2026-04-01')).toBe('2026-01-01');
    expect(formatSignedPercentBR(null)).toBe('—');
    expect(formatSignedPercentBR(0.01)).toBe('0,0%');
    expect(formatSignedPercentBR(12.34)).toBe('+12,3%');
    expect(formatPurchaseSummaryPreview(1, 500)).toContain('1 item');
    expect(formatPurchaseSummaryPreview(3, 1500)).toContain('3 itens');
  });

  it('cobre períodos 6m/12m, custos maiores que 1 real, variação negativa e data curta', () => {
    expect(getIngredientHistoryPeriodRange('6m', '2026-06-15').startDate).toBe('2025-12-15');
    expect(getIngredientHistoryPeriodRange('12m', '2026-06-15').startDate).toBe('2025-06-15');
    expect(subtractMonthsISO('invalid', 1)).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(formatUnitCostCentsBRL(250, 'kg')).toContain('2,50');
    expect(formatUnitCostCentsBRL(0, 'g')).toContain('0,00');
    expect(formatHistoryAxisDateBR('2026')).toBe('—');
    expect(formatSignedPercentBR(Number.NaN)).toBe('—');
    expect(formatSignedPercentBR(-4.56)).toBe('-4,6%');
  });
});
