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
});
