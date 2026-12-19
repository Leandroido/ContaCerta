import { describe, expect, it } from 'vitest';
import { BLUEPRINT_LIMITS } from './blueprintLimits';

describe('blueprintLimits', () => {
  it('mantém padrões de ID, data ISO e limites em centavos compatíveis com as regras', () => {
    expect(BLUEPRINT_LIMITS.ID_PATTERN.test('abc_123-XYZ')).toBe(true);
    expect(BLUEPRINT_LIMITS.ISO_DATE_PATTERN.test('2026-03-19')).toBe(true);
    expect(BLUEPRINT_LIMITS.ISO_DATE_PATTERN.test('19/03/2026')).toBe(false);
    expect(BLUEPRINT_LIMITS.UNIT_PRICE_CENTS_MAX).toBe(100_000_000);
  });
});
