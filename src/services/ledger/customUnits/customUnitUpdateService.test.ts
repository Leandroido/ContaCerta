import { describe, expect, it, vi } from 'vitest';

const commitChunkedOps = vi.fn(async () => undefined);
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
  collectAffectedKitUpdates: () => ({ ops: [], updatedKitProducts: [], updatedKitItems: [] }),
  applyKitCascadeToMaps: vi.fn(),
}));

import { updateCustomUnitRecord } from '@/src/services/ledger/customUnits/customUnitUpdateService';
import type { LedgerSessionCtx } from '@/src/services/ledger/ledgerTypes';
import type { CustomUnit, Product } from '@/src/types/ledger';

describe('customUnitUpdateService', () => {
  it('lança erro quando a unidade não existe', async () => {
    const ctx = {
      workspaceId: 'w1',
      maps: { customUnits: new Map() },
      emitters: { customUnits: vi.fn() },
    } as unknown as LedgerSessionCtx;

    await expect(updateCustomUnitRecord(ctx, 'missing', { code: 'cx', label: 'Caixa' })).rejects.toThrow(/não encontrada/i);
  });

  it('atualiza sigla da unidade e propaga para produtos dependentes', async () => {
    const unit: CustomUnit = {
      id: 'cu1', ownerId: 'u1', code: 'pct', label: 'Pacote', createdAtMs: 1, updatedAtMs: 1,
    };
    const prod = { id: 'p1', name: 'Pão', unit: 'pct', isKit: false, costPriceCents: 100 } as Product;
    const emitters = {
      customUnits: vi.fn(), products: vi.fn(), ingredients: vi.fn(),
      recipeItems: vi.fn(), kitItems: vi.fn(),
    };
    const ctx = {
      workspaceId: 'w1',
      maps: {
        customUnits: new Map([['cu1', unit]]),
        products: new Map([['p1', prod]]),
        ingredients: new Map(),
        recipeItems: new Map(),
        kitItems: new Map(),
      },
      emitters,
    } as unknown as LedgerSessionCtx;

    await updateCustomUnitRecord(ctx, 'cu1', { code: 'pco', label: 'Pacote Novo' });

    expect(commitChunkedOps).toHaveBeenCalledTimes(1);
    expect(ctx.maps.customUnits.get('cu1')?.code).toBe('pco');
    expect(ctx.maps.products.get('p1')?.unit).toBe('pco');
    expect(emitters.customUnits).toHaveBeenCalledTimes(1);
    expect(emitters.products).toHaveBeenCalledTimes(1);
  });
});
