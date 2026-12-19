import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { LedgerSessionCtx } from '@/src/services/ledger/ledgerTypes';
import {
  createPaymentMethodRecord,
  deletePaymentMethodRecord,
  updatePaymentMethodRecord,
} from '@/src/services/ledger/paymentMethodService';
import type { WorkspacePaymentMethod } from '@/src/types/ledger';

const fsMocks = vi.hoisted(() => ({
  setDoc: vi.fn(),
  updateDoc: vi.fn(),
  deleteDoc: vi.fn(),
  doc: vi.fn((...segments: unknown[]) => ({ id: String(segments[segments.length - 1] ?? 'pm_auto') })),
  collection: vi.fn((_db: unknown, ...segments: string[]) => segments.join('/')),
  handleFirestoreError: vi.fn((err: unknown, _op?: string, _path?: string) => {
    throw err;
  }),
}));

vi.mock('firebase/firestore', () => ({
  collection: (...args: unknown[]) => fsMocks.collection(args[0], ...(args.slice(1) as string[])),
  doc: (...args: unknown[]) => fsMocks.doc(...args),
  setDoc: (...args: unknown[]) => fsMocks.setDoc(...args),
  updateDoc: (...args: unknown[]) => fsMocks.updateDoc(...args),
  deleteDoc: (...args: unknown[]) => fsMocks.deleteDoc(...args),
  serverTimestamp: () => 'SERVER_TS',
}));

vi.mock('@/src/services/firebase', () => ({
  db: {},
  OperationType: { CREATE: 'create', UPDATE: 'update', DELETE: 'delete' },
  handleFirestoreError: (err: unknown, op: string, path: string) => fsMocks.handleFirestoreError(err, op, path),
}));

function createCtx(): LedgerSessionCtx {
  return {
    uid: 'uid_1',
    workspaceId: 'ws_1',
    maps: {
      paymentMethods: new Map<string, WorkspacePaymentMethod>(),
      payments: new Map(),
    },
    emitters: {
      paymentMethods: vi.fn(),
    },
  } as unknown as LedgerSessionCtx;
}

describe('paymentMethodService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('creates, updates and deletes a payment method syncing local cache', async () => {
    const ctx = createCtx();
    fsMocks.doc.mockReturnValueOnce({ id: 'pm_new' });
    fsMocks.setDoc.mockResolvedValueOnce(undefined);

    const created = await createPaymentMethodRecord(ctx, { code: 'cartao', label: 'Cartão', active: true });
    expect(created.id).toBe('pm_new');
    expect(ctx.maps.paymentMethods.get('pm_new')?.label).toBe('Cartão');
    expect(ctx.emitters.paymentMethods).toHaveBeenCalledTimes(1);

    fsMocks.updateDoc.mockResolvedValueOnce(undefined);
    await updatePaymentMethodRecord(ctx, 'pm_new', { code: 'cartao', label: 'Cartão Crédito', active: false });
    expect(ctx.maps.paymentMethods.get('pm_new')).toMatchObject({ label: 'Cartão Crédito', active: false });
    expect(ctx.emitters.paymentMethods).toHaveBeenCalledTimes(2);

    fsMocks.deleteDoc.mockResolvedValueOnce(undefined);
    await deletePaymentMethodRecord(ctx, 'pm_new');
    expect(ctx.maps.paymentMethods.has('pm_new')).toBe(false);
    expect(ctx.emitters.paymentMethods).toHaveBeenCalledTimes(3);
  });

  it('delegates firestore errors to handleFirestoreError', async () => {
    const ctx = createCtx();
    fsMocks.doc.mockReturnValueOnce({ id: 'pm_err' });
    fsMocks.setDoc.mockRejectedValueOnce(new Error('permission-denied'));

    await expect(
      createPaymentMethodRecord(ctx, { code: 'boleto', label: 'Boleto', active: true })
    ).rejects.toThrow('permission-denied');
    expect(fsMocks.handleFirestoreError).toHaveBeenCalledWith(
      expect.any(Error),
      'create',
      'workspaces/ws_1/paymentMethods/pm_err'
    );
  });
});
