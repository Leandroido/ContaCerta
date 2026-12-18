import { describe, expect, it } from 'vitest';
import {
  buildBulkPurchaseHistoryNote,
  getAllowedUnitsForIngredientPurchase,
} from '@/src/utils/ingredients/ingredientPurchaseHelpers';
import type { Ingredient, RecipeItem } from '@/src/types/ledger';

describe('ingredientPurchaseHelpers', () => {
  it('compõe notas padronizadas de compra', () => {
    expect(buildBulkPurchaseHistoryNote('', '')).toBe('Entrada de compra');
    expect(buildBulkPurchaseHistoryNote('Atacadão', '')).toBe('Compra — Atacadão');
    expect(buildBulkPurchaseHistoryNote('', 'lote A')).toBe('Compra — lote A');
    expect(buildBulkPurchaseHistoryNote('Atacadão', 'lote A')).toBe('Compra (Atacadão) — lote A');
  });

  it('restringe unidades compatíveis quando ingrediente está em receitas', () => {
    const ing = { id: 'i1', name: 'Farinha', unit: 'kg' } as Ingredient;
    const recipe = [{ id: 'r1', ingredientId: 'i1', unit: 'g' } as RecipeItem];

    expect(getAllowedUnitsForIngredientPurchase(ing, recipe)).toEqual(['g', 'kg']);
    expect(getAllowedUnitsForIngredientPurchase(ing, [])).toContain('lt');
  });
});
