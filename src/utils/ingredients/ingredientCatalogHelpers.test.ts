import { describe, expect, it } from 'vitest';
import {
  buildIngredientFormFromItem,
  buildRecipeCountByIngredientId,
  createEmptyIngredientForm,
  filterIngredientsByQuery,
  groupHistoryByIngredientId,
  parseIngredientFormPayload,
} from '@/src/utils/ingredients/ingredientCatalogHelpers';
import type { Ingredient, IngredientPriceHistoryEntry, RecipeItem } from '@/src/types/ledger';

describe('ingredientCatalogHelpers', () => {
  const ing: Ingredient = {
    id: 'i1', ownerId: 'u1', name: 'Farinha', unit: 'kg', packageQuantity: 1.5,
    packagePriceCents: 1290, notes: 'tipo 1', createdAtMs: 1, updatedAtMs: 1,
  };

  it('monta formulário, filtra por consulta e valida payload', () => {
    expect(createEmptyIngredientForm('2026-06-01').recordedDate).toBe('2026-06-01');
    const form = buildIngredientFormFromItem(ing, '2026-06-01');
    expect(form.packageQuantityText).toBe('1,5');
    expect(form.packagePriceText).toBe('12,90');

    expect(filterIngredientsByQuery([ing], 'tipo 1')).toHaveLength(1);
    expect(filterIngredientsByQuery([ing], 'açúcar')).toHaveLength(0);

    const parsed = parseIngredientFormPayload(form, '2026-06-01');
    expect('payload' in parsed && parsed.payload.packagePriceCents).toBe(1290);
    expect(parseIngredientFormPayload({ ...form, packageQuantityText: '0' }, '2026-06-01')).toHaveProperty('error');
  });

  it('conta receitas por ingrediente e ordena histórico do mais recente para o mais antigo', () => {
    const recipes: RecipeItem[] = [
      { id: 'r1', ownerId: 'u1', productId: 'p1', ingredientId: 'i1', ingredientNameSnapshot: 'Farinha', quantity: 1, unit: 'kg', createdAtMs: 1, updatedAtMs: 1 },
      { id: 'r2', ownerId: 'u1', productId: 'p2', ingredientId: 'i1', ingredientNameSnapshot: 'Farinha', quantity: 1, unit: 'kg', createdAtMs: 2, updatedAtMs: 2 },
    ];
    expect(buildRecipeCountByIngredientId(recipes).get('i1')?.size).toBe(2);

    const entries: IngredientPriceHistoryEntry[] = [
      { id: 'h1', ownerId: 'u1', ingredientId: 'i1', ingredientNameSnapshot: 'Farinha', unit: 'kg', packageQuantity: 1, packagePriceCents: 1000, recordedDate: '2026-01-01', notes: '', createdAtMs: 1 },
      { id: 'h2', ownerId: 'u1', ingredientId: 'i1', ingredientNameSnapshot: 'Farinha', unit: 'kg', packageQuantity: 1, packagePriceCents: 1200, recordedDate: '2026-02-01', notes: '', createdAtMs: 2 },
    ];
    expect(groupHistoryByIngredientId(entries).get('i1')?.map((e) => e.id)).toEqual(['h2', 'h1']);
  });
});
