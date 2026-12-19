import { describe, expect, it } from 'vitest';
import {
  DEFAULT_BASIC_UNIT_ORDER,
  DEFAULT_BASIC_UNITS,
  isValidKitPricingMode,
  VALID_MEASURE_UNITS,
} from './catalogDefaults';

describe('catalogDefaults', () => {
  it('valida modos de precificação de kit e ordenação das unidades básicas', () => {
    expect(isValidKitPricingMode('sum')).toBe(true);
    expect(isValidKitPricingMode('average')).toBe(true);
    expect(isValidKitPricingMode('other')).toBe(false);
    expect(DEFAULT_BASIC_UNIT_ORDER.get('un')).toBe(0);
    expect(DEFAULT_BASIC_UNITS.length).toBeGreaterThanOrEqual(9);
    expect(VALID_MEASURE_UNITS).toContain('kg');
  });
});
