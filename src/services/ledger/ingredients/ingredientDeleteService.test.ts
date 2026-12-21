import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  commitChunkedOps: vi.fn(async () => undefined),
  getDocs: vi.fn(async () => ({ docs: [] as Array<{ id: string }> })),
  limit: vi.fn((n: number) => ({ type: 'limit', n })),
}));

vi.mock('firebase/firestore', () => ({
  collection: () => ({}),
  doc: (_db: unknown, _b: string, _c: string, id: string) => ({ id }),
  getDocs: mocks.getDocs,
  limit: mocks.limit,
  query: () => ({}),
  where: () => ({}),
}));
vi.mock('@/src/services/firebase', () => ({
  db: {},
  OperationType: { DELETE: 'delete' },
  handleFirestoreError: (err: unknown) => { throw err; },
}));
vi.mock('@/src/services/firestoreMappers', () => ({
  commitChunkedOps: (...args: unknown[]) => mocks.commitChunkedOps(...(args as [])),
  mapIngredientPriceHistoryDoc: (d: { id: string }) => ({ id: d.id, ingredientId: 'i1' }),
}));

import { deleteIngredientRecord } from '@/src/services/ledger/ingredients/ingredientDeleteService';
import type { LedgerSessionCtx } from '@/src/services/ledger/ledgerTypes';

describe('ingredientDeleteService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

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
    expect(mocks.commitChunkedOps).toHaveBeenCalledTimes(1);
    expect(freeCtx.maps.ingredients.has('i1')).toBe(false);
    expect(freeCtx.maps.ingredientPriceHistory.has('h1')).toBe(false);
  });

  it('busca histórico remoto quando não carregado e ignora falha na busca', async () => {
    mocks.getDocs.mockResolvedValueOnce({ docs: [{ id: 'h-remote' }] });
    const ctx = {
      workspaceId: 'w1',
      maps: {
        ingredients: new Map([['i1', { id: 'i1' }]]),
        recipeItems: new Map(),
        ingredientPriceHistory: new Map([['h-remote', { id: 'h-remote', ingredientId: 'i1' }]]),
      },
      emitters: { ingredients: vi.fn(), ingredientPriceHistory: vi.fn() },
    } as unknown as LedgerSessionCtx;

    await deleteIngredientRecord(ctx, 'i1', false);
    expect(mocks.getDocs).toHaveBeenCalledTimes(1);
    expect(ctx.maps.ingredientPriceHistory.has('h-remote')).toBe(false);

    mocks.getDocs.mockRejectedValueOnce(new Error('network'));
    const fallbackCtx = {
      workspaceId: 'w1',
      maps: {
        ingredients: new Map([['i1', { id: 'i1' }]]),
        recipeItems: new Map(),
        ingredientPriceHistory: new Map([['h-local', { id: 'h-local', ingredientId: 'i1' }]]),
      },
      emitters: { ingredients: vi.fn(), ingredientPriceHistory: vi.fn() },
    } as unknown as LedgerSessionCtx;

    await deleteIngredientRecord(fallbackCtx, 'i1', false);
    expect(fallbackCtx.maps.ingredientPriceHistory.has('h-local')).toBe(false);
  });

  it('propaga erro de commitChunkedOps sem remover do mapa local', async () => {
    mocks.commitChunkedOps.mockRejectedValueOnce(new Error('commit-fail'));
    const ctx = {
      workspaceId: 'w1',
      maps: {
        ingredients: new Map([['i1', { id: 'i1' }]]),
        recipeItems: new Map(),
        ingredientPriceHistory: new Map(),
      },
      emitters: { ingredients: vi.fn(), ingredientPriceHistory: vi.fn() },
    } as unknown as LedgerSessionCtx;

    await expect(deleteIngredientRecord(ctx, 'i1', true)).rejects.toThrow('commit-fail');
    expect(ctx.maps.ingredients.has('i1')).toBe(true);
  });
});
