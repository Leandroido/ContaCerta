import { describe, expect, it, vi, afterEach } from 'vitest';
import { validateIngredientInput } from '@/src/utils/validators/ingredientValidators';
import { BLUEPRINT_LIMITS } from '@/src/utils/constants';
import { getTodayISODate } from '@/src/utils/formatters';

describe('validateIngredientInput', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('valida e sanitiza corretamente um ingrediente válido', () => {
    const result = validateIngredientInput({
      name: '  Farinha de Trigo  ',
      unit: 'kg',
      packageQuantity: 1.23456,
      packagePriceCents: 899.4,
      notes: '  Pacote 1kg  ',
      recordedDate: '2026-03-10',
    });

    expect(result.valid).toBe(true);
    expect(result.errors).toEqual([]);
    expect(result.sanitized).toEqual({
      name: 'Farinha de Trigo',
      unit: 'kg',
      packageQuantity: 1.2346,
      packagePriceCents: 899,
      notes: 'Pacote 1kg',
      recordedDate: '2026-03-10',
    });
  });

  it('usa a data de hoje quando recordedDate não é informada', () => {
    const result = validateIngredientInput({
      name: 'Açúcar',
      unit: 'kg',
      packageQuantity: 1,
      packagePriceCents: 500,
      notes: '',
    });

    expect(result.valid).toBe(true);
    expect(result.sanitized.recordedDate).toBe(getTodayISODate());
  });

  it('rejeita nome vazio ou apenas espaços', () => {
    const result = validateIngredientInput({
      name: '   ',
      unit: 'kg',
      packageQuantity: 1,
      packagePriceCents: 500,
      notes: '',
    });

    expect(result.valid).toBe(false);
    expect(result.errors).toContain('Informe o nome do ingrediente.');
  });

  it('rejeita unidade de medida inválida', () => {
    const result = validateIngredientInput({
      name: 'Sal',
      unit: 'kg x',
      packageQuantity: 1,
      packagePriceCents: 200,
      notes: '',
    });

    expect(result.valid).toBe(false);
    expect(result.errors).toContain('Selecione uma unidade de medida válida.');
  });

  it('rejeita quantidade menor ou igual a zero ou acima do limite', () => {
    const zeroResult = validateIngredientInput({
      name: 'Óleo',
      unit: 'L',
      packageQuantity: 0,
      packagePriceCents: 600,
      notes: '',
    });
    const overResult = validateIngredientInput({
      name: 'Óleo',
      unit: 'L',
      packageQuantity: BLUEPRINT_LIMITS.INGREDIENT_QTY_MAX + 1,
      packagePriceCents: 600,
      notes: '',
    });

    expect(zeroResult.valid).toBe(false);
    expect(zeroResult.errors).toContain('Informe uma quantidade de embalagem/referência maior que zero.');
    expect(overResult.valid).toBe(false);
    expect(overResult.errors).toContain('Informe uma quantidade de embalagem/referência maior que zero.');
  });

  it('rejeita valor negativo ou acima do limite', () => {
    const negativeResult = validateIngredientInput({
      name: 'Leite',
      unit: 'L',
      packageQuantity: 1,
      packagePriceCents: -10,
      notes: '',
    });
    const overResult = validateIngredientInput({
      name: 'Leite',
      unit: 'L',
      packageQuantity: 1,
      packagePriceCents: BLUEPRINT_LIMITS.UNIT_PRICE_CENTS_MAX + 1,
      notes: '',
    });

    expect(negativeResult.valid).toBe(false);
    expect(negativeResult.errors).toContain('Informe um valor válido para o ingrediente.');
    expect(overResult.valid).toBe(false);
    expect(overResult.errors).toContain('Informe um valor válido para o ingrediente.');
  });

  it('rejeita data de registro inválida e aplica fallback na data sanitizada', () => {
    const result = validateIngredientInput({
      name: 'Manteiga',
      unit: 'g',
      packageQuantity: 200,
      packagePriceCents: 1200,
      notes: '',
      recordedDate: '10/03/2026',
    });

    expect(result.valid).toBe(false);
    expect(result.errors).toContain('Data do registro de preço inválida.');
    expect(result.sanitized.recordedDate).toBe(getTodayISODate());
  });
});
