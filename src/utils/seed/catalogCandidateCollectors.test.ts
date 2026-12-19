import { describe, expect, it } from 'vitest';
import type { Ingredient, Product, RecipeItem } from '@/src/types/ledger';
import { collectCandidateCategoryNames, collectCandidateUnits } from './catalogCandidateCollectors';

describe('catalogCandidateCollectors', () => {
  it('inclui categorias e unidades personalizadas usadas em produtos, ingredientes e receitas', () => {
    const products = [
      { category: 'Sazonais', unit: 'cx' } as Product,
      { category: '  ', unit: 'un' } as Product,
    ];
    const ingredients = [{ unit: 'ml' } as Ingredient];
    const recipeItems = [{ unit: 'bdj' } as RecipeItem];

    const categories = collectCandidateCategoryNames(products);
    const units = collectCandidateUnits(products, ingredients, recipeItems);

    expect(categories.has('Sazonais')).toBe(true);
    expect(units.has('cx')).toBe(true);
    expect(units.has('bdj')).toBe(true);
    expect(units.has('ml')).toBe(true);
  });
});
