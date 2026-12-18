import { describe, expect, it, vi } from 'vitest';

vi.mock('firebase/firestore', () => ({
  doc: (_db: unknown, ...parts: string[]) => ({ path: parts.join('/') }),
  serverTimestamp: () => 'SERVER_TS',
}));
vi.mock('@/src/services/firebase', () => ({ db: {} }));

import { collectUnitRenameRecipeKitOps } from '@/src/services/ledger/customUnits/unitRenameRecipeKitOps';
import type { LedgerMaps } from '@/src/services/ledger/ledgerTypes';
import type { KitItem, RecipeItem } from '@/src/types/ledger';

describe('unitRenameRecipeKitOps', () => {
  it('atualiza apenas recipeItems e kitItems com a sigla antiga (case-insensitive)', () => {
    const rec = {
      id: 'r1', productId: 'p1', ingredientId: 'i1', ingredientNameSnapshot: 'Farinha',
      quantity: 2, unit: 'PCT',
    } as RecipeItem;
    const otherRec = {
      id: 'r2', productId: 'p1', ingredientId: 'i2', ingredientNameSnapshot: 'Sal',
      quantity: 1, unit: 'kg',
    } as RecipeItem;
    const ki = {
      id: 'k1', kitProductId: 'kit1', componentProductId: 'p1',
      componentProductNameSnapshot: 'Pão', componentUnitSnapshot: 'pct', quantity: 3,
    } as KitItem;

    const maps = {
      recipeItems: new Map([['r1', rec], ['r2', otherRec]]),
      kitItems: new Map([['k1', ki]]),
    } as unknown as LedgerMaps;

    const result = collectUnitRenameRecipeKitOps({
      maps, basePath: 'workspaces/w1', oldCodeLower: 'pct', newCode: 'pco', now: 50,
    });

    expect(result.ops).toHaveLength(2);
    expect(result.updatedRecipesMap.get('r1')?.unit).toBe('pco');
    expect(result.updatedRecipesMap.has('r2')).toBe(false);
    expect(result.updatedKitItemsMap.get('k1')?.componentUnitSnapshot).toBe('pco');
  });
});
