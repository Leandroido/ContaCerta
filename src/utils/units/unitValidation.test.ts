import { describe, expect, it } from 'vitest';
import { validateCustomUnitInput, wouldCreateUnitConversionCycle } from '@/src/utils/units/unitValidation';
import type { CustomUnit } from '@/src/types/ledger';

const existing: CustomUnit[] = [
  { id: 'u1', ownerId: 'o1', code: 'cx', label: 'Caixa', conversionQuantity: 12, conversionBaseUnit: 'un', createdAtMs: 1, updatedAtMs: 1 },
  { id: 'u2', ownerId: 'o1', code: 'fardo', label: 'Fardo', conversionQuantity: 4, conversionBaseUnit: 'cx', createdAtMs: 1, updatedAtMs: 1 },
];

describe('unitValidation', () => {
  it('detecta ciclos diretos e indiretos de conversão', () => {
    expect(wouldCreateUnitConversionCycle('un', 'un')).toBe(true);
    expect(wouldCreateUnitConversionCycle('un', 'fardo', existing)).toBe(true);
    expect(wouldCreateUnitConversionCycle('palete', 'fardo', existing)).toBe(false);
  });

  it('valida cadastro válido, duplicidade e ciclo circular', () => {
    const ok = validateCustomUnitInput({ code: 'BDJ', label: 'Bandeja', conversionQuantity: 30, conversionBaseUnit: 'un' }, existing);
    expect(ok.valid).toBe(true);
    expect(ok.sanitized).toEqual({ code: 'bdj', label: 'Bandeja', conversionQuantity: 30, conversionBaseUnit: 'un' });

    const dup = validateCustomUnitInput({ code: 'cx', label: 'Caixa' }, existing);
    expect(dup.valid).toBe(false);
    expect(dup.errors[0]).toContain('já está cadastrada');

    const cyc = validateCustomUnitInput({ code: 'un', label: 'Unidade', conversionQuantity: 1, conversionBaseUnit: 'fardo' }, existing);
    expect(cyc.valid).toBe(false);
    expect(cyc.errors[0]).toContain('circular');
  });
});
