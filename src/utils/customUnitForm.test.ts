import { describe, expect, it } from 'vitest';
import { buildValidatedConversionInput } from '@/src/utils/customUnitForm';

describe('customUnitForm', () => {
  it('retorna somente sigla e rótulo quando não há equivalência informada', () => {
    expect(buildValidatedConversionInput('fd', 'Fardo', '', '')).toEqual({ code: 'fd', label: 'Fardo' });
  });

  it('valida quantidade positiva e unidade de destino quando há equivalência', () => {
    expect(buildValidatedConversionInput('cx', 'Caixa', '12', 'UN')).toEqual({
      code: 'cx', label: 'Caixa', conversionQuantity: 12, conversionBaseUnit: 'un',
    });
    expect(() => buildValidatedConversionInput('cx', 'Caixa', '0', 'un')).toThrow(/maior que zero/i);
    expect(() => buildValidatedConversionInput('cx', 'Caixa', '12', '')).toThrow(/unidade de destino/i);
  });
});
