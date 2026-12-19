import { describe, expect, it } from 'vitest';
import type { ProductCategory } from '@/src/types/ledger';
import {
  collectProductCategories,
  validateCategoryInput,
} from '@/src/utils/validators/categoryValidators';

const existing: ProductCategory[] = [
  { id: 'c1', ownerId: 'u1', name: 'Bebidas', createdAtMs: 1, updatedAtMs: 1 },
];

describe('categoryValidators', () => {
  it('valida criação, duplicidade case-insensitive e edição ignorando o próprio ID', () => {
    expect(validateCategoryInput({ name: '  ' }).valid).toBe(false);
    expect(validateCategoryInput({ name: 'bebidas' }, existing).valid).toBe(false);
    expect(validateCategoryInput({ name: 'Bebidas' }, existing, 'c1')).toEqual({
      valid: true,
      errors: [],
      sanitized: { name: 'Bebidas' },
    });
  });

  it('coleta categorias únicas ordenadas em pt-BR a partir de produtos e extras', () => {
    expect(
      collectProductCategories(
        [{ category: 'Salgados' }, { category: ' ' }, { category: 'Bebidas' }],
        ['Doces', { name: 'Salgados' }, { name: '  ' }]
      )
    ).toEqual(['Bebidas', 'Doces', 'Salgados']);
  });
});
