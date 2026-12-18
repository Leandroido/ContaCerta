import { describe, expect, it, vi } from 'vitest';

const deleteDoc = vi.fn(async () => undefined);
vi.mock('firebase/firestore', () => ({
  doc: (_db: unknown, ...parts: string[]) => ({ path: parts.join('/') }),
  deleteDoc: (...args: unknown[]) => deleteDoc(...(args as [])),
}));
vi.mock('@/src/services/firebase', () => ({
  db: {},
  OperationType: { DELETE: 'delete' },
  handleFirestoreError: (err: unknown) => { throw err; },
}));

import { deleteCustomUnitRecord } from '@/src/services/ledger/customUnits/customUnitDeleteService';
import type { LedgerSessionCtx } from '@/src/services/ledger/ledgerTypes';
import type { CustomUnit, Product } from '@/src/types/ledger';

describe('customUnitDeleteService', () => {
  it('bloqueia exclusão quando a unidade está em uso em produtos', async () => {
    const unit: CustomUnit = { id: 'cu1', ownerId: 'u1', code: 'cx', label: 'Caixa', createdAtMs: 1, updatedAtMs: 1 };
    const ctx = {
      workspaceId: 'w1',
      maps: {
        customUnits: new Map([['cu1', unit]]),
        products: new Map([['p1', { id: 'p1', unit: 'CX' } as Product]]),
        ingredients: new Map(),
        recipeItems: new Map(),
      },
      emitters: { customUnits: vi.fn() },
    } as unknown as LedgerSessionCtx;

    await expect(deleteCustomUnitRecord(ctx, 'cu1')).rejects.toThrow(/em uso/i);
    expect(deleteDoc).not.toHaveBeenCalled();
  });

  it('exclui unidade sem vínculos e atualiza mapa e emitter', async () => {
    const unit: CustomUnit = { id: 'cu1', ownerId: 'u1', code: 'cx', label: 'Caixa', createdAtMs: 1, updatedAtMs: 1 };
    const ctx = {
      workspaceId: 'w1',
      maps: {
        customUnits: new Map([['cu1', unit]]),
        products: new Map(),
        ingredients: new Map(),
        recipeItems: new Map(),
      },
      emitters: { customUnits: vi.fn() },
    } as unknown as LedgerSessionCtx;

    await deleteCustomUnitRecord(ctx, 'cu1');

    expect(deleteDoc).toHaveBeenCalledTimes(1);
    expect(ctx.maps.customUnits.has('cu1')).toBe(false);
    expect(ctx.emitters.customUnits).toHaveBeenCalledTimes(1);
  });
});
