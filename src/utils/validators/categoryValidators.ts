/**
 * Validadores e utilitários de categorias de produto.
 */
import type { Product, ProductCategory, ProductCategoryInput } from '@/src/types/ledger';
import { BLUEPRINT_LIMITS } from '@/src/utils/constants';

/** Valida criação ou renomeação de categoria armazenada na coleção `/categories`. */
export function validateCategoryInput(
  input: ProductCategoryInput,
  existingCategories: ReadonlyArray<ProductCategory> = [],
  ignoreCategoryId?: string
): { valid: boolean; errors: string[]; sanitized: { name: string } } {
  const errors: string[] = [];
  const name = (input.name ?? '').trim().slice(0, BLUEPRINT_LIMITS.PRODUCT_CATEGORY_MAX);

  if (!name) {
    errors.push('Informe o nome da categoria.');
  } else {
    const duplicated = existingCategories.some(
      (cat) => cat.id !== ignoreCategoryId && cat.name.trim().toLowerCase() === name.toLowerCase()
    );
    if (duplicated) {
      errors.push(`A categoria "${name}" já existe.`);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    sanitized: { name },
  };
}

/** Coleta categorias únicas a partir dos produtos cadastrados e das categorias gravadas no banco. */
export function collectProductCategories(
  products: ReadonlyArray<Pick<Product, 'category'>>,
  extraCategories: ReadonlyArray<string | Pick<ProductCategory, 'name'>> = []
): string[] {
  const set = new Set<string>();
  for (const p of products) {
    const trimmed = p.category.trim();
    if (trimmed) set.add(trimmed);
  }
  for (const extra of extraCategories) {
    const raw = typeof extra === 'string' ? extra : extra.name;
    const trimmed = raw.trim();
    if (trimmed) set.add(trimmed);
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR'));
}
