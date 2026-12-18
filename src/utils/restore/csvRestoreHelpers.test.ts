import { describe, expect, it } from 'vitest';
import {
  buildBackupSummary,
  createEmptyBackupResult,
  getCsvCol,
  parseCsvLine,
  parseCsvNumber,
  parseCsvPositiveInt,
  sanitizeCsvValue,
} from '@/src/utils/restore/csvRestoreHelpers';

describe('csvRestoreHelpers', () => {
  it('sanitiza aspas e prefixo anti-fórmula e divide linhas CSV com ponto e vírgula', () => {
    expect(sanitizeCsvValue('"\'=SOMA(A1)"')).toBe('=SOMA(A1)');
    expect(parseCsvLine('id;"Doceria ""Sol""";10,50')).toEqual(['id', 'Doceria "Sol"', '10,50']);
  });

  it('extrai colunas, converte números e monta resumo de entidades', () => {
    expect(getCsvCol(['id', 'name'], ['p_1', 'Bolo'], 'name')).toBe('Bolo');
    expect(getCsvCol(['id'], ['p_1', 'Fallback'], 'missing', 1)).toBe('Fallback');
    expect(parseCsvNumber('12,5')).toBe(12.5);
    expect(parseCsvPositiveInt('-5')).toBe(0);
    expect(parseCsvPositiveInt('42')).toBe(42);

    const result = createEmptyBackupResult([]);
    result.products.push({
      id: 'p_1',
      name: 'Bolo',
      sku: '',
      category: 'Geral',
      unit: 'un',
      unitPriceCents: 1000,
      active: true,
      showInSales: true,
      ownerId: 'u_1',
      createdAtMs: 1,
      updatedAtMs: 1,
    });
    expect(buildBackupSummary(result).totalEntities).toBe(1);
    expect(buildBackupSummary(result).counts.products).toBe(1);
  });
});
