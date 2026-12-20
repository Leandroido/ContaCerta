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

  it('valida entrada inválida, salva campos opcionais de receita/kit, emite kitItems e propaga erro', async () => {
    const ctx = {
      workspaceId: 'w1',
      uid: 'u1',
      maps: { products: new Map() },
      emitters: { products: vi.fn(), kitItems: vi.fn() },
    } as unknown as LedgerSessionCtx;

    await expect(
      updateProductRecord(ctx, 'p2', {
        name: '', sku: '', category: 'Geral', unit: 'un', unitPriceCents: 100, active: true,
      })
    ).rejects.toThrow();

    collectAffectedKitUpdates.mockReturnValueOnce({
      ops: [],
      updatedKitProducts: [],
      updatedKitItems: [{ id: 'ki1' } as never],
    });

    await updateProductRecord(ctx, 'p2', {
      name: 'Kit Festa',
      sku: 'KF1',
      category: 'Kits',
      unit: 'cx',
      unitPriceCents: 5000,
      costPriceCents: 2500,
      recipeYield: 2,
      recipeNotes: 'Embalar bem',
      recipeCompleted: true,
      isKit: true,
      kitPricingMode: 'sum',
      showInSales: true,
      active: true,
    });

    const saved = ctx.maps.products.get('p2');
    expect(saved?.costPriceCents).toBe(2500);
    expect(saved?.recipeYield).toBe(2);
    expect(saved?.recipeNotes).toBe('Embalar bem');
    expect(saved?.recipeCompleted).toBe(true);
    expect(saved?.isKit).toBe(true);
    expect(saved?.kitPricingMode).toBe('sum');
    expect(ctx.emitters.kitItems).toHaveBeenCalledTimes(1);

    commitChunkedOps.mockRejectedValueOnce(new Error('firestore fail'));
    await expect(
      updateProductRecord(ctx, 'p2', {
        name: 'Kit Festa', sku: 'KF1', category: 'Kits', unit: 'cx', unitPriceCents: 5000, active: true,
      })
    ).rejects.toThrow('firestore fail');
  });
});
