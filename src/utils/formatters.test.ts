import { describe, expect, it } from 'vitest';
import {
  calculateLineSubtotalCents,
  centsToInputString,
  formatBRL,
  formatIngredientNormalizedCost,
  parseBRLToCents,
  parsePositiveQuantity,
} from '@/src/utils/formatters';

describe('formatters', () => {
  it('formata centavos em BRL e lida com valores não finitos', () => {
    expect(formatBRL(12345).replace(/\u00a0/g, ' ')).toBe('R$ 123,45');
    expect(formatBRL(Number.NaN).replace(/\u00a0/g, ' ')).toBe('R$ 0,00');
  });

  it('formata custo normalizado de ingrediente com 2 ou 4 casas decimais', () => {
    expect(formatIngredientNormalizedCost(1000, 0, 'g')).toBe('—');
    expect(formatIngredientNormalizedCost(500, 1000, 'g').replace(/\u00a0/g, ' ')).toBe('R$ 0,005 / g');
    expect(formatIngredientNormalizedCost(1000, 2, 'kg').replace(/\u00a0/g, ' ')).toBe('R$ 5,00 / kg');
  });

  it('converte entradas monetárias e quantidades positivas', () => {
    expect(parseBRLToCents('R$ 1.250,50')).toBe(125050);
    expect(parseBRLToCents('45,9')).toBe(4590);
    expect(parseBRLToCents('12.34')).toBe(1234);
    expect(parseBRLToCents('')).toBeNull();
    expect(parseBRLToCents('10,123')).toBeNull();

    expect(parsePositiveQuantity('2,5')).toBe(2.5);
    expect(parsePositiveQuantity('0')).toBeNull();
    expect(parsePositiveQuantity('1.23456')).toBeNull();
  });

  it('converte centavos para input e calcula subtotal de linha', () => {
    expect(centsToInputString(1250)).toBe('12,50');
    expect(centsToInputString(-50)).toBe('0,00');

    expect(calculateLineSubtotalCents(2.5, 1000)).toBe(2500);
    expect(calculateLineSubtotalCents(0, 1000)).toBe(0);
    expect(calculateLineSubtotalCents(2, -100)).toBe(0);
  });
});
