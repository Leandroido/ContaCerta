import { describe, expect, it, vi } from 'vitest';

const commitChunkedOps = vi.fn(async () => undefined);
vi.mock('firebase/firestore', () => ({
  collection: () => ({}),
  doc: (_db: unknown, _b: string, _c: string, id: string) => ({ id }),
  getDocs: vi.fn(async () => ({ docs: [] })),
  query: () => ({}),
  where: () => ({}),
}));
vi.mock('@/src/services/firebase', () => ({
  db: {},
  OperationType: { DELETE: 'delete' },
  handleFirestoreError: (err: unknown) => { throw err; },
}));
vi.mock('@/src/services/firestoreMappers', () => ({
  commitChunkedOps: () => commitChunkedOps(),
  mapIngredientPriceHistoryDoc: (d: { id: string }) => ({ id: d.id }),
}));

import { deleteIngredientRecord } from '@/src/services/ledger/ingredients/ingredientDeleteService';
import type { LedgerSessionCtx } from '@/src/services/ledger/ledgerTypes';

describe('ingredientDeleteService', () => {
  it('bloqueia exclusão quando ingrediente está em receita e remove junto com histórico quando livre', async () => {
    const blockedCtx = {
      workspaceId: 'w1',
      maps: {
        ingredients: new Map([['i1', { id: 'i1' }]]),
        recipeItems: new Map([['r1', { ingredientId: 'i1' }]]),
        ingredientPriceHistory: new Map(),
      },
      emitters: { ingredients: vi.fn(), ingredientPriceHistory: vi.fn() },
    } as unknown as LedgerSessionCtx;

    await expect(deleteIngredientRecord(blockedCtx, 'i1', true)).rejects.toThrow(/receita/i);

    const freeCtx = {
      workspaceId: 'w1',
      maps: {
        ingredients: new Map([['i1', { id: 'i1' }]]),
        recipeItems: new Map(),
        ingredientPriceHistory: new Map([['h1', { id: 'h1', ingredientId: 'i1' }]]),
      },
      emitters: { ingredients: vi.fn(), ingredientPriceHistory: vi.fn() },
    } as unknown as LedgerSessionCtx;

    await deleteIngredientRecord(freeCtx, 'i1', true);
    expect(commitChunkedOps).toHaveBeenCalledTimes(1);
    expect(freeCtx.maps.ingredients.has('i1')).toBe(false);
    expect(freeCtx.maps.ingredientPriceHistory.has('h1')).toBe(false);
  });
});
