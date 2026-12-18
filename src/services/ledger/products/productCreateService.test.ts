import { describe, expect, it, vi } from 'vitest';

const setDoc = vi.fn(async () => undefined);
vi.mock('firebase/firestore', () => ({
  collection: (_db: unknown, ...parts: string[]) => ({ path: parts.join('/') }),
  doc: () => ({ id: 'prod-1' }),
  setDoc: (...args: unknown[]) => setDoc(...(args as [])),
  serverTimestamp: () => 'SERVER_TS',
}));
vi.mock('@/src/services/firebase', () => ({
  db: {},
  OperationType: { CREATE: 'create' },
  handleFirestoreError: (err: unknown) => { throw err; },
}));

import { createProductRecord } from '@/src/services/ledger/products/productCreateService';
import type { LedgerSessionCtx } from '@/src/services/ledger/ledgerTypes';

describe('productCreateService', () => {
  it('cria produto válido com showInSales padrão true', async () => {
    const ctx = {
      workspaceId: 'w1',
      uid: 'u1',
      maps: { products: new Map() },
      emitters: { products: vi.fn() },
    } as unknown as LedgerSessionCtx;

    const id = await createProductRecord(ctx, {
      name: 'Bolo de Cenoura',
      sku: 'BOL-1',
      category: 'Bolos',
      unit: 'un',
      unitPriceCents: 2500,
      active: true,
    });

    expect(id).toBe('prod-1');
    expect(setDoc).toHaveBeenCalledTimes(1);
    expect(ctx.maps.products.get('prod-1')?.showInSales).toBe(true);
    expect(ctx.emitters.products).toHaveBeenCalledTimes(1);
  });

  it('rejeita produto sem nome antes de gravar no Firestore', async () => {
    const ctx = {
      workspaceId: 'w1',
      uid: 'u1',
      maps: { products: new Map() },
      emitters: { products: vi.fn() },
    } as unknown as LedgerSessionCtx;

    await expect(
      createProductRecord(ctx, { name: '', sku: '', category: 'Bolos', unit: 'un', unitPriceCents: 100, active: true })
    ).rejects.toThrow();
  });
});
