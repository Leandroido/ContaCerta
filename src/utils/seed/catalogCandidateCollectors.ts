/**
 * Coletores puros de candidatos de categorias e unidades padrão a partir do catálogo existente.
 */
import type { Ingredient, Product, RecipeItem } from '@/src/types/ledger';
import {
  DEFAULT_BASIC_UNITS,
  DEFAULT_CATEGORY_NAMES,
  isValidMeasureUnit,
  normalizeCustomUnitCode,
} from '@/src/utils/ledger';

/** Reúne nomes de categorias padrão e categorias já usadas nos produtos cadastrados. */
export function collectCandidateCategoryNames(products: Iterable<Product>): Set<string> {
  const candidates = new Set<string>(DEFAULT_CATEGORY_NAMES);
  for (const prod of products) {
    const cat = prod.category.trim();
    if (cat) candidates.add(cat);
  }
  return candidates;
}

/** Reúne unidades básicas padrão e siglas válidas usadas em produtos, ingredientes e receitas. */
export function collectCandidateUnits(
  products: Iterable<Product>,
  ingredients: Iterable<Ingredient>,
  recipeItems: Iterable<RecipeItem>
): Map<string, { code: string; label: string }> {
  const basicLabelByCode = new Map<string, string>(
    DEFAULT_BASIC_UNITS.map((u) => [u.code.toLowerCase(), u.label])
  );
  const candidates = new Map<string, { code: string; label: string }>();

  for (const basic of DEFAULT_BASIC_UNITS) {
    candidates.set(basic.code.toLowerCase(), { code: basic.code, label: basic.label });
  }

  const collectUsed = (rawUnit: string) => {
    const code = normalizeCustomUnitCode(rawUnit);
    if (!code || !isValidMeasureUnit(code)) return;
    const key = code.toLowerCase();
    if (!candidates.has(key)) {
      candidates.set(key, { code, label: basicLabelByCode.get(key) ?? code });
    }
  };

  for (const prod of products) collectUsed(prod.unit);
  for (const ing of ingredients) collectUsed(ing.unit);
  for (const rec of recipeItems) collectUsed(rec.unit);

  return candidates;
}
