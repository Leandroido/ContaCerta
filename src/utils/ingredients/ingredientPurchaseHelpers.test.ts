import { describe, expect, it } from 'vitest';
import {
  buildBulkPurchaseHistoryNote,
  getAllowedUnitsForIngredientPurchase,
} from '@/src/utils/ingredients/ingredientPurchaseHelpers';
import type { CustomUnit, Ingredient, RecipeItem } from '@/src/types/ledger';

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

  it('inclui unidades customizadas e garante que a unidade do ingrediente esteja presente', () => {
    const ing = { id: 'i2', name: 'Essência', unit: 'gota' } as Ingredient;
    const customUnits: Partial<CustomUnit>[] = [
      { id: 'cu1', code: 'gota', label: 'Gota', createdAtMs: 1, updatedAtMs: 1 },
      { id: 'cu2', code: 'frasco', label: 'Frasco', createdAtMs: 1, updatedAtMs: 1 },
    ];
    const allowed = getAllowedUnitsForIngredientPurchase(ing, [], customUnits as CustomUnit[]);
    expect(allowed).toContain('gota');
    expect(allowed).toContain('frasco');
  });
});
