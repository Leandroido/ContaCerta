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

  it('rejeita sigla vazia, trunca sigla longa ao limite, rejeita quantidade <= 0, destino vazio e auto-conversão', () => {
    expect(validateCustomUnitInput({ code: '   ' }).valid).toBe(false);
    const longCode = validateCustomUnitInput({ code: 'siglamuitolonga1234567890' });
    expect(longCode.valid).toBe(true);
    expect(longCode.sanitized.code.length).toBeLessThanOrEqual(20);

    const badQty = validateCustomUnitInput({ code: 'pct', conversionQuantity: 0, conversionBaseUnit: 'un' });
    expect(badQty.valid).toBe(false);
    expect(badQty.errors[0]).toContain('maior que zero');

    const badBase = validateCustomUnitInput({ code: 'pct', conversionQuantity: 5, conversionBaseUnit: '' as 'un' });
    expect(badBase.valid).toBe(false);
    expect(badBase.errors[0]).toContain('destino válida');

    const selfConv = validateCustomUnitInput({ code: 'pct', conversionQuantity: 2, conversionBaseUnit: 'pct' });
    expect(selfConv.valid).toBe(false);
    expect(selfConv.errors[0]).toContain('ela mesma');
  });
});
