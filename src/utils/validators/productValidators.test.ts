import { describe, expect, it } from 'vitest';
import {
  buildDuplicateProductName,
  validateProductInput,
} from '@/src/utils/validators/productValidators';

describe('productValidators', () => {
  it('valida e sanitiza produto completo com receita e kit', () => {
    const res = validateProductInput({
      name: '  Pão Francês  ',
      sku: ' P1 ',
      category: '',
      unit: '',
      unitPriceCents: 150,
      costPriceCents: 60,
      recipeYield: 10.12345,
      recipeNotes: ' Assar 15min ',
      recipeCompleted: true,
      isKit: false,
      kitPricingMode: 'sum',
      showInSales: true,
      active: true,
    });
    expect(res.valid).toBe(true);
    expect(res.sanitized.category).toBe('Geral');
    expect(res.sanitized.unit).toBe('un');
    expect(res.sanitized.recipeYield).toBe(10.1235);
    expect(res.sanitized.recipeNotes).toBe('Assar 15min');
  });

  it('rejeita campos inválidos de produto', () => {
    const res = validateProductInput({
      name: ' ',
      sku: '',
      category: '',
      unit: 'un',
      unitPriceCents: -1,
      costPriceCents: -5,
      recipeYield: 0,
      kitPricingMode: 'invalido' as 'sum',
      active: true,
    });
    expect(res.valid).toBe(false);
    expect(res.errors.length).toBeGreaterThanOrEqual(4);
  });

  it('gera nomes únicos com sufixo (cópia) evitando colisões', () => {
    expect(buildDuplicateProductName('Bolo', [])).toBe('Bolo (cópia)');
    expect(buildDuplicateProductName('Bolo (cópia)', ['Bolo (cópia)'])).toBe('Bolo (cópia 2)');
    expect(buildDuplicateProductName('Bolo', ['Bolo (cópia)', 'Bolo (cópia 2)'])).toBe('Bolo (cópia 3)');
  });
});
