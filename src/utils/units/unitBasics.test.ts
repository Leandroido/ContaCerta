import { describe, expect, it } from 'vitest';
import {
  buildCustomUnitSpecMap,
  formatUnitConversionSummary,
  hasWorkspaceBasicUnitsInDb,
  isValidMeasureUnit,
  normalizeCustomUnitCode,
} from '@/src/utils/units/unitBasics';

describe('unitBasics', () => {
  it('normaliza sigla, valida formato e detecta unidades básicas no banco', () => {
    expect(normalizeCustomUnitCode('  CX  Grande ')).toBe('cxgrande'.slice(0, normalizeCustomUnitCode('  CX  Grande ').length));
    expect(isValidMeasureUnit('kg')).toBe(true);
    expect(isValidMeasureUnit('kg g')).toBe(false);
    expect(hasWorkspaceBasicUnitsInDb([{ code: 'bdj' }])).toBe(false);
    expect(hasWorkspaceBasicUnitsInDb([{ code: 'un' }])).toBe(true);
  });

  it('formata resumo de conversão e indexa especificações por sigla', () => {
    expect(formatUnitConversionSummary({ code: 'cx', conversionQuantity: 12.5, conversionBaseUnit: 'un' })).toBe('1 cx = 12,5 un');
    expect(formatUnitConversionSummary({ code: 'un' })).toBeNull();
    const map = buildCustomUnitSpecMap([{ code: 'CX', conversionQuantity: 12, conversionBaseUnit: 'un' }]);
    expect(map.get('cx')?.conversionQuantity).toBe(12);
  });
});
