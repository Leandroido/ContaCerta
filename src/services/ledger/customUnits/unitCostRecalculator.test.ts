import { describe, expect, it, vi } from 'vitest';

const collectAffectedKitUpdates = vi.fn(() => ({
  ops: [{ kind: 'update' as const, ref: { path: 'workspaces/w1/products/kit1' }, data: {} }],
  updatedKitProducts: [],
  updatedKitItems: [],
}));

vi.mock('firebase/firestore', () => ({
  doc: (_db: unknown, ...parts: string[]) => ({ path: parts.join('/') }),
  serverTimestamp: () => 'SERVER_TS',
}));
vi.mock('@/src/services/firebase', () => ({ db: {} }));
vi.mock('@/src/services/ledger/kitCostCascade', () => ({
  collectAffectedKitUpdates: () => collectAffectedKitUpdates(),
}));

import {
  dedupeUpdateOps,
  recalculateRecipesAndKitsForUnit,
} from '@/src/services/ledger/customUnits/unitCostRecalculator';
import type { LedgerBatchOp } from '@/src/services/firestoreMappers';
import type { LedgerMaps } from '@/src/services/ledger/ledgerTypes';
import type { Ingredient, Product, RecipeItem } from '@/src/types/ledger';

describe('unitCostRecalculator', () => {
  it('deduplica updates pelo path preservando a última escrita', () => {
    const ops = [
      { kind: 'update', ref: { path: 'a/1' }, data: { v: 1 } },
      { kind: 'update', ref: { path: 'a/2' }, data: { v: 2 } },
      { kind: 'update', ref: { path: 'a/1' }, data: { v: 3 } },
    ] as unknown as LedgerBatchOp[];

    const deduped = dedupeUpdateOps(ops);
    expect(deduped).toHaveLength(2);
    expect(deduped[0]).toMatchObject({ data: { v: 2 } });
    expect(deduped[1]).toMatchObject({ data: { v: 3 } });
  });

  it('recalcula custo de produto com receita e aciona cascata de kits', () => {
    const prod = { id: 'p1', isKit: false, recipeYield: 1, costPriceCents: 100, unit: 'un' } as Product;
    const ing = { id: 'i1', unit: 'kg', packageQuantity: 1, packagePriceCents: 1000 } as Ingredient;
    const rec = { id: 'r1', productId: 'p1', ingredientId: 'i1', quantity: 500, unit: 'g' } as RecipeItem;

    const maps = {
      ingredients: new Map([['i1', ing]]),
      recipeItems: new Map([['r1', rec]]),
      kitItems: new Map(),
    } as unknown as LedgerMaps;
    const nextProductsMap = new Map([['p1', prod]]);
    const updatedProductsMap = new Map<string, Product>();

    const result = recalculateRecipesAndKitsForUnit({
      maps, basePath: 'workspaces/w1', newCode: 'un', now: 10, conversionChanged: true,
      nextCustomUnitsMap: new Map(), nextProductsMap, updatedProductsMap,
      updatedIngredientsLocal: [], updatedRecipesMap: new Map(), updatedKitItemsMap: new Map(),
    });

    expect(updatedProductsMap.get('p1')?.costPriceCents).toBe(500);
    expect(result.ops).toHaveLength(2);
    expect(collectAffectedKitUpdates).toHaveBeenCalledTimes(1);
  });
});
