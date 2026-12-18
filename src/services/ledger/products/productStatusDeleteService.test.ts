import { describe, expect, it, vi } from 'vitest';

const updateDoc = vi.fn(async () => undefined);
const batchDelete = vi.fn();
const batchCommit = vi.fn(async () => undefined);

vi.mock('firebase/firestore', () => ({
  doc: (_db: unknown, ...parts: string[]) => ({ path: parts.join('/') }),
  updateDoc: (...args: unknown[]) => updateDoc(...(args as [])),
  writeBatch: () => ({ delete: batchDelete, commit: batchCommit }),
  serverTimestamp: () => 'SERVER_TS',
}));
vi.mock('@/src/services/firebase', () => ({
  db: {},
  OperationType: { UPDATE: 'update', DELETE: 'delete' },
  handleFirestoreError: (err: unknown) => { throw err; },
}));

import {
  deleteProductRecord,
  toggleProductActiveRecord,
  toggleProductShowInSalesRecord,
} from '@/src/services/ledger/products/productStatusDeleteService';
import type { LedgerSessionCtx } from '@/src/services/ledger/ledgerTypes';
import type { KitItem, Product } from '@/src/types/ledger';

describe('productStatusDeleteService', () => {
  it('alterna active e showInSales no Firestore e mapa local', async () => {
    const prod = { id: 'p1', active: true, showInSales: false } as Product;
    const ctx = {
      workspaceId: 'w1',
      maps: { products: new Map([['p1', prod]]), recipeItems: new Map(), kitItems: new Map() },
      emitters: { products: vi.fn(), recipeItems: vi.fn(), kitItems: vi.fn() },
    } as unknown as LedgerSessionCtx;

    await toggleProductActiveRecord('w1', prod);
    await toggleProductShowInSalesRecord(ctx, prod);

    expect(updateDoc).toHaveBeenCalledTimes(2);
    expect(ctx.maps.products.get('p1')?.showInSales).toBe(true);
    expect(ctx.emitters.products).toHaveBeenCalledTimes(1);
  });

  it('bloqueia exclusão se produto compõe outro kit e exclui com limpeza quando livre', async () => {
    const blockedCtx = {
      workspaceId: 'w1',
      maps: {
        products: new Map([['p1', { id: 'p1' } as Product]]),
        recipeItems: new Map(),
        kitItems: new Map([['k1', { id: 'k1', kitProductId: 'kit-2', componentProductId: 'p1' } as KitItem]]),
      },
      emitters: { products: vi.fn(), recipeItems: vi.fn(), kitItems: vi.fn() },
    } as unknown as LedgerSessionCtx;
    await expect(deleteProductRecord(blockedCtx, 'p1')).rejects.toThrow(/parte de um ou mais kits/i);

    const freeCtx = {
      workspaceId: 'w1',
      maps: {
        products: new Map([['p1', { id: 'p1' } as Product]]),
        recipeItems: new Map([['r1', { id: 'r1', productId: 'p1' }]]),
        kitItems: new Map(),
      },
      emitters: { products: vi.fn(), recipeItems: vi.fn(), kitItems: vi.fn() },
    } as unknown as LedgerSessionCtx;
    await deleteProductRecord(freeCtx, 'p1');
    expect(batchDelete).toHaveBeenCalledTimes(2);
    expect(batchCommit).toHaveBeenCalledTimes(1);
    expect(freeCtx.maps.products.has('p1')).toBe(false);
    expect(freeCtx.maps.recipeItems.has('r1')).toBe(false);
  });
});
