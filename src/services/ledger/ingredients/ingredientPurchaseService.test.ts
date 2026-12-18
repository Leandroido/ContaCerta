import { describe, expect, it, vi } from 'vitest';

const commitChunkedOps = vi.fn(async () => undefined);
vi.mock('firebase/firestore', () => ({
  collection: () => ({}),
  doc: () => ({ id: 'h-buy-1' }),
  serverTimestamp: () => 'SERVER_TS',
}));
vi.mock('@/src/services/firebase', () => ({
  db: {},
  OperationType: { WRITE: 'write' },
  handleFirestoreError: (err: unknown) => { throw err; },
}));
vi.mock('@/src/services/firestoreMappers', () => ({
  commitChunkedOps: () => commitChunkedOps(),
}));
vi.mock('@/src/services/ledger/kitCostCascade', () => ({
  applyKitCascadeToMaps: vi.fn(),
  recalculateRecipeProductsAndKits: () => ({
    ops: [],
    updatedProductsLocal: [{ id: 'p1', ownerId: 'u1', name: 'Bolo', sku: '', category: '', unit: 'un', unitPriceCents: 2000, active: true, createdAtMs: 1, updatedAtMs: 2 }],
    kitCascade: { ops: [], updatedKitProducts: [], updatedKitItems: [] },
  }),
}));

import { registerIngredientsPurchaseRecord } from '@/src/services/ledger/ingredients/ingredientPurchaseService';
import type { LedgerSessionCtx } from '@/src/services/ledger/ledgerTypes';

describe('ingredientPurchaseService', () => {
  it('registra compra em lote, grava histórico e retorna resumo de itens/produtos afetados', async () => {
    const ingredients = new Map([
      ['i1', { id: 'i1', ownerId: 'u1', name: 'Leite', unit: 'lt', packageQuantity: 1, packagePriceCents: 500, notes: '', createdAtMs: 1, updatedAtMs: 1 }],
    ]);
    const ctx = {
      workspaceId: 'w1',
      uid: 'u1',
      maps: {
        ingredients,
        ingredientPriceHistory: new Map(),
        recipeItems: new Map([['r1', { id: 'r1', productId: 'p1', ingredientId: 'i1' }]]),
        customUnits: new Map(),
        products: new Map(),
      },
      emitters: { ingredients: vi.fn(), ingredientPriceHistory: vi.fn(), products: vi.fn(), kitItems: vi.fn() },
    } as unknown as LedgerSessionCtx;

    const result = await registerIngredientsPurchaseRecord(ctx, {
      purchaseDate: '2026-01-10',
      supplierOrNotes: 'Atacado',
      items: [{ ingredientId: 'i1', packageQuantity: 2, unit: 'lt', packagePriceCents: 1100, notes: '' }],
    });

    expect(commitChunkedOps).toHaveBeenCalledTimes(1);
    expect(result).toEqual({ updatedIngredientsCount: 1, affectedProductsCount: 1, totalSpentCents: 1100 });
    expect(ctx.maps.ingredients.get('i1')?.packagePriceCents).toBe(1100);
    expect(ctx.maps.ingredientPriceHistory.size).toBe(1);
  });
});
