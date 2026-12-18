import { describe, expect, it } from 'vitest';
import {
  areUnitsCompatible,
  convertQuantityBetweenUnits,
  getCompatibleUnits,
} from '@/src/utils/units/unitMath';

describe('unitMath', () => {
  const custom = [
    { code: 'saco', conversionQuantity: 5, conversionBaseUnit: 'kg' },
    { code: 'cx', conversionQuantity: 12, conversionBaseUnit: 'un' },
  ];

  it('converte entre unidades nativas e equivalências encadeadas personalizadas', () => {
    expect(convertQuantityBetweenUnits(2, 'kg', 'g')).toBe(2000);
    expect(convertQuantityBetweenUnits(1.5, 'saco', 'g', custom)).toBe(7500);
    expect(convertQuantityBetweenUnits(1, 'cx', 'kg', custom)).toBeNull();
    expect(convertQuantityBetweenUnits(-1, 'kg', 'g')).toBeNull();
  });

  it('verifica compatibilidade e lista unidades compatíveis', () => {
    expect(areUnitsCompatible('saco', 'g', custom)).toBe(true);
    expect(areUnitsCompatible('cx', 'ml', custom)).toBe(false);
    expect(getCompatibleUnits('saco', custom)).toEqual(expect.arrayContaining(['g', 'kg', 'saco']));
  });
});
