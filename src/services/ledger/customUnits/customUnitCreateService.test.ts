import { describe, expect, it, vi } from 'vitest';

const setDoc = vi.fn(async () => undefined);
vi.mock('firebase/firestore', () => ({
  collection: (_db: unknown, ...parts: string[]) => ({ path: parts.join('/') }),
  doc: () => ({ id: 'cu-new' }),
  setDoc: (...args: unknown[]) => setDoc(...(args as [])),
  serverTimestamp: () => 'SERVER_TS',
}));
vi.mock('@/src/services/firebase', () => ({
  db: {},
  OperationType: { CREATE: 'create' },
  handleFirestoreError: (err: unknown) => { throw err; },
}));

import { createCustomUnitRecord } from '@/src/services/ledger/customUnits/customUnitCreateService';
import type { LedgerSessionCtx } from '@/src/services/ledger/ledgerTypes';

describe('customUnitCreateService', () => {
  it('cria unidade personalizada com conversão e atualiza mapa e emitter', async () => {
    const ctx = {
      workspaceId: 'w1',
      uid: 'u1',
      maps: { customUnits: new Map() },
      emitters: { customUnits: vi.fn() },
    } as unknown as LedgerSessionCtx;

    const created = await createCustomUnitRecord(ctx, {
      code: 'cx',
      label: 'Caixa',
      conversionQuantity: 12,
      conversionBaseUnit: 'un',
    });

    expect(created.id).toBe('cu-new');
    expect(created.conversionQuantity).toBe(12);
    expect(setDoc).toHaveBeenCalledTimes(1);
    expect(ctx.maps.customUnits.has('cu-new')).toBe(true);
    expect(ctx.emitters.customUnits).toHaveBeenCalledTimes(1);
  });

  it('rejeita unidade inválida antes de gravar no Firestore', async () => {
    const ctx = {
      workspaceId: 'w1',
      uid: 'u1',
      maps: { customUnits: new Map() },
      emitters: { customUnits: vi.fn() },
    } as unknown as LedgerSessionCtx;

    await expect(createCustomUnitRecord(ctx, { code: '', label: 'Inválida' })).rejects.toThrow();
  });
});
