import { describe, expect, it, vi } from 'vitest';

const commitChunkedOps = vi.fn(async () => undefined);
const collectAffectedKitUpdates = vi.fn(() => ({ ops: [], updatedKitProducts: [], updatedKitItems: [] }));

vi.mock('firebase/firestore', () => ({
  doc: (_db: unknown, ...parts: string[]) => ({ path: parts.join('/') }),
  deleteField: () => 'DELETE_FIELD',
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
  collectAffectedKitUpdates: () => collectAffectedKitUpdates(),
  applyKitCascadeToMaps: vi.fn(),
}));

import { updateProductRecord } from '@/src/services/ledger/products/productUpdateService';
import type { LedgerSessionCtx } from '@/src/services/ledger/ledgerTypes';
import type { Product } from '@/src/types/ledger';

describe('productUpdateService', () => {
  it('atualiza produto, preserva showInSales anterior e aciona cascata de kits', async () => {
    const existing: Product = {
      id: 'p1', ownerId: 'u1', name: 'Pão', sku: 'PAO-1', category: 'Padaria', unit: 'un',
      unitPriceCents: 1000, active: true, showInSales: false, createdAtMs: 1, updatedAtMs: 1,
    };
    const ctx = {
      workspaceId: 'w1',
      uid: 'u1',
      maps: { products: new Map([['p1', existing]]) },
      emitters: { products: vi.fn(), kitItems: vi.fn() },
    } as unknown as LedgerSessionCtx;

    await updateProductRecord(ctx, 'p1', {
      name: 'Pão Caseiro', sku: 'PAO-1', category: 'Padaria', unit: 'un', unitPriceCents: 1200, active: true,
    });

    expect(commitChunkedOps).toHaveBeenCalledTimes(1);
    expect(collectAffectedKitUpdates).toHaveBeenCalledTimes(1);
    expect(ctx.maps.products.get('p1')?.name).toBe('Pão Caseiro');
    expect(ctx.maps.products.get('p1')?.showInSales).toBe(false);
    expect(ctx.emitters.products).toHaveBeenCalledTimes(1);
  });
});
