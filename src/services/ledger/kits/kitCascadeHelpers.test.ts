import { describe, expect, it, vi } from 'vitest';

vi.mock('@/src/services/firebase', () => ({ db: {} }));
vi.mock('firebase/firestore', () => ({
  doc: (...args: unknown[]) => ({ path: args.slice(1).join('/') }),
  deleteField: () => '__delete__',
  serverTimestamp: () => '__ts__',
}));

import { applyKitCascadeToMaps, buildKitCostUpdateOp, indexKitAndRecipeLines } from '@/src/services/ledger/kits/kitCascadeHelpers';
import type { LedgerMaps } from '@/src/services/ledger/ledgerTypes';
import type { KitItem, Product, RecipeItem } from '@/src/types/ledger';

describe('kitCascadeHelpers', () => {
  it('indexa linhas, cria operação de atualização e aplica cascata nos mapas', () => {
    const ki: KitItem = {
      id: 'ki1', ownerId: 'u1', kitProductId: 'k1', componentProductId: 'p1',
      componentProductNameSnapshot: 'Pão', componentUnitSnapshot: 'un', quantity: 2, createdAtMs: 1, updatedAtMs: 1,
    };
    const rec: RecipeItem = {
      id: 'r1', ownerId: 'u1', productId: 'p1', ingredientId: 'i1',
      ingredientNameSnapshot: 'Farinha', quantity: 1, unit: 'kg', createdAtMs: 1, updatedAtMs: 1,
    };
    const idx = indexKitAndRecipeLines([ki], [rec]);
    expect(idx.kitLinesByKitId.get('k1')).toHaveLength(1);
    expect(idx.kitItemsByComponentId.get('p1')).toHaveLength(1);
    expect(idx.recipeLinesByProductId.get('p1')).toHaveLength(1);

    const op = buildKitCostUpdateOp('workspaces/w1', 'k1', 500);
    expect(op.kind).toBe('update');

    const maps = { products: new Map<string, Product>(), kitItems: new Map<string, KitItem>() } as LedgerMaps;
    const prod: Product = {
      id: 'k1', ownerId: 'u1', name: 'Kit', sku: '', category: 'Geral', active: true, unit: 'un', unitPriceCents: 1000,
      costPriceCents: 500, isKit: true, createdAtMs: 1, updatedAtMs: 1,
    };
    applyKitCascadeToMaps(maps, { ops: [op], updatedKitProducts: [prod], updatedKitItems: [ki] });
    expect(maps.products.get('k1')?.costPriceCents).toBe(500);
    expect(maps.kitItems.get('ki1')?.id).toBe('ki1');
  });
});
