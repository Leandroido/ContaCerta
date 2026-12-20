import { describe, expect, it } from 'vitest';
import {
  buildMonthBuckets,
  formatQuantityBR,
  getPeriodRangeForPreset,
  isDateInPeriod,
} from '@/src/utils/analytics/salesPeriodHelpers';

describe('salesPeriodHelpers', () => {
  it('calcula intervalos de preset, verifica data no período e gera baldes mensais', () => {
    expect(getPeriodRangeForPreset('current_month', '2026-02-10')).toEqual({
      startDate: '2026-02-01',
      endDate: '2026-02-28',
    });
    expect(isDateInPeriod('2026-02-15', '2026-02-01', '2026-02-28')).toBe(true);
    expect(isDateInPeriod('2026-01-31', '2026-02-01', '2026-02-28')).toBe(false);
    expect(buildMonthBuckets('2026-01-01', '2026-03-15').map((b) => b.monthKey)).toEqual([
      '2026-01',
      '2026-02',
      '2026-03',
    ]);
    expect(formatQuantityBR(1.5)).toBe('1,5');
  });

  it('cobre presets 3m/6m/12m, entradas vazias, datas invertidas e limite máximo de meses', () => {
    expect(getPeriodRangeForPreset('3m', '2026-02-10')).toEqual({ startDate: '2025-12-01', endDate: '2026-02-28' });
    expect(getPeriodRangeForPreset('6m', '2026-06-10')).toEqual({ startDate: '2026-01-01', endDate: '2026-06-30' });
    expect(getPeriodRangeForPreset('12m', '2026-06-10')).toEqual({ startDate: '2025-07-01', endDate: '2026-06-30' });

    expect(isDateInPeriod('', '2026-01-01', '2026-12-31')).toBe(false);
    expect(isDateInPeriod('2027-01-01', '2026-01-01', '2026-12-31')).toBe(false);
    expect(isDateInPeriod('2026-05-10')).toBe(true);

    expect(buildMonthBuckets('2026-03-01', '2026-01-01').map((b) => b.monthKey)).toEqual([
      '2026-01',
      '2026-02',
      '2026-03',
    ]);
    expect(buildMonthBuckets('2025-01-01', '2026-05-01', 3).map((b) => b.monthKey)).toEqual([
      '2026-03',
      '2026-04',
      '2026-05',
    ]);
  });
});
