import { describe, expect, it, vi } from 'vitest';

const commitChunkedOps = vi.fn(async () => undefined);
vi.mock('firebase/firestore', () => ({
  collection: () => ({}),
  doc: () => ({ id: 'h-new' }),
  serverTimestamp: () => 'SERVER_TS',
}));
vi.mock('@/src/services/firebase', () => ({
  db: {},
  OperationType: { UPDATE: 'update' },
  handleFirestoreError: (err: unknown) => { throw err; },
}));
vi.mock('@/src/services/firestoreMappers', () => ({
  commitChunkedOps: () => commitChunkedOps(),
}));
vi.mock('@/src/services/ledger/kitCostCascade', () => ({
  applyKitCascadeToMaps: vi.fn(),
  recalculateRecipeProductsAndKits: () => ({
    ops: [],
    updatedProductsLocal: [],
    kitCascade: { ops: [], updatedKitProducts: [], updatedKitItems: [] },
  }),
}));

import { updateIngredientRecord } from '@/src/services/ledger/ingredients/ingredientUpdateService';
import type { LedgerSessionCtx } from '@/src/services/ledger/ledgerTypes';

describe('ingredientUpdateService', () => {
  it('atualiza preço, registra histórico e sincroniza snapshot nas receitas ao renomear', async () => {
    const ingredients = new Map([
      ['i1', { id: 'i1', ownerId: 'u1', name: 'Cacau', unit: 'kg', packageQuantity: 1, packagePriceCents: 1000, notes: '', createdAtMs: 1, updatedAtMs: 1 }],
    ]);
    const recipeItems = new Map([
      ['r1', { id: 'r1', ownerId: 'u1', productId: 'p1', ingredientId: 'i1', ingredientNameSnapshot: 'Cacau', quantity: 1, unit: 'kg', createdAtMs: 1, updatedAtMs: 1 }],
    ]);
    const ctx = {
      workspaceId: 'w1',
      uid: 'u1',
      maps: { ingredients, ingredientPriceHistory: new Map(), recipeItems, customUnits: new Map(), products: new Map() },
      emitters: { ingredients: vi.fn(), ingredientPriceHistory: vi.fn(), recipeItems: vi.fn(), products: vi.fn(), kitItems: vi.fn() },
    } as unknown as LedgerSessionCtx;

    await updateIngredientRecord(ctx, 'i1', {
      name: 'Cacau 70%', unit: 'kg', packageQuantity: 1, packagePriceCents: 1500, notes: '',
    });

    expect(commitChunkedOps).toHaveBeenCalledTimes(1);
    expect(ctx.maps.ingredients.get('i1')?.packagePriceCents).toBe(1500);
    expect(ctx.maps.recipeItems.get('r1')?.ingredientNameSnapshot).toBe('Cacau 70%');
    expect(ctx.maps.ingredientPriceHistory.size).toBe(1);
  });
});
