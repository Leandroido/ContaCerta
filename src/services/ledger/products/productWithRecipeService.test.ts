import { describe, expect, it, vi } from 'vitest';

const commitChunkedOps = vi.fn(async () => undefined);
vi.mock('firebase/firestore', () => ({
  collection: (_db: unknown, ...parts: string[]) => ({ path: parts.join('/') }),
  doc: (_db: unknown, ...parts: string[]) => ({ id: parts[parts.length - 1] ?? 'new-id', path: parts.join('/') }),
  deleteField: () => 'DELETE_FIELD',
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
vi.mock('@/src/services/ledger/productRecipeOps', () => ({
  buildRecipeLineOps: () => ({
    ops: [],
    createdLocalRecipeItems: [{ id: 'r-new', productId: 'p1', ingredientId: 'i1', quantity: 500, unit: 'g' }],
  }),
}));
vi.mock('@/src/services/ledger/kitCostCascade', () => ({
  collectAffectedKitUpdates: () => ({ ops: [], updatedKitProducts: [], updatedKitItems: [] }),
  applyKitCascadeToMaps: vi.fn(),
}));

import { saveProductWithRecipeRecord } from '@/src/services/ledger/products/productWithRecipeService';
import type { LedgerSessionCtx } from '@/src/services/ledger/ledgerTypes';
import type { Ingredient, Product } from '@/src/types/ledger';

describe('productWithRecipeService', () => {
  it('substitui linhas de receita antigas e atualiza mapas/emitters ao editar produto', async () => {
    const ing = { id: 'i1', name: 'Farinha', unit: 'kg', packageQuantity: 1, packagePriceCents: 1000 } as Ingredient;
    const prod: Product = {
      id: 'p1', ownerId: 'u1', name: 'Pão', sku: 'PAO-1', category: 'Padaria', unit: 'un',
      unitPriceCents: 1500, active: true, createdAtMs: 1, updatedAtMs: 1,
    };
    const emitters = { products: vi.fn(), recipeItems: vi.fn(), kitItems: vi.fn() };
    const ctx = {
      workspaceId: 'w1',
      uid: 'u1',
      maps: {
        products: new Map([['p1', prod]]),
        ingredients: new Map([['i1', ing]]),
        customUnits: new Map(),
        recipeItems: new Map([['r-old', { id: 'r-old', productId: 'p1' }]]),
        kitItems: new Map(),
      },
      emitters,
    } as unknown as LedgerSessionCtx;

    const id = await saveProductWithRecipeRecord(ctx, {
      productId: 'p1',
      product: { name: 'Pão', sku: 'PAO-1', category: 'Padaria', unit: 'un', unitPriceCents: 1500, active: true },
      recipeItems: [{ ingredientId: 'i1', quantity: 500, unit: 'g' }],
      recipeYield: 1,
    });

    expect(id).toBe('p1');
    expect(commitChunkedOps).toHaveBeenCalledTimes(1);
    expect(ctx.maps.recipeItems.has('r-old')).toBe(false);
    expect(ctx.maps.recipeItems.has('r-new')).toBe(true);
    expect(emitters.products).toHaveBeenCalledTimes(1);
    expect(emitters.recipeItems).toHaveBeenCalledTimes(1);
  });
});
