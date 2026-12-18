import { describe, expect, it, vi } from 'vitest';

vi.mock('@/src/services/firebase', () => ({ db: {} }));
vi.mock('firebase/firestore', () => ({
  doc: (...args: unknown[]) => ({ path: args.slice(1).join('/') }),
  deleteField: () => '__delete__',
  serverTimestamp: () => '__ts__',
}));

import { recalculateRecipeProductsAndKits } from '@/src/services/ledger/kits/recalculateRecipeProductsAndKits';
import type { LedgerMaps } from '@/src/services/ledger/ledgerTypes';
import type { Ingredient, Product, RecipeItem } from '@/src/types/ledger';

describe('recalculateRecipeProductsAndKits', () => {
  it('recalcula produto com receita quando insumo muda', () => {
    const ing: Ingredient = { id: 'i1', ownerId: 'u1', name: 'Farinha', unit: 'kg', packageQuantity: 1, packagePriceCents: 1000, notes: '', createdAtMs: 1, updatedAtMs: 1 };
    const prod: Product = { id: 'p1', ownerId: 'u1', name: 'Pão', sku: '', category: 'Geral', active: true, unit: 'un', unitPriceCents: 500, costPriceCents: 100, recipeYield: 2, createdAtMs: 1, updatedAtMs: 1 };
    const rec: RecipeItem = { id: 'r1', ownerId: 'u1', productId: 'p1', ingredientId: 'i1', ingredientNameSnapshot: 'Farinha', quantity: 1, unit: 'kg', createdAtMs: 1, updatedAtMs: 1 };

    const maps = {
      products: new Map([['p1', prod]]),
      kitItems: new Map(),
      recipeItems: new Map([['r1', rec]]),
      ingredients: new Map([['i1', ing]]),
      customUnits: new Map(),
    } as unknown as LedgerMaps;

    const res = recalculateRecipeProductsAndKits({
      maps, basePath: 'workspaces/w1', now: 10, targetProductIds: ['p1'],
      nextIngredientsMap: new Map([['i1', ing]]), allRecipeItems: [rec], customUnits: [],
    });

    expect(res.updatedProductsLocal[0]?.costPriceCents).toBe(500);
    expect(res.ops).toHaveLength(1);
  });
});
