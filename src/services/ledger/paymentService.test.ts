import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { LedgerSessionCtx } from '@/src/services/ledger/ledgerTypes';
import { createPaymentRecord, deletePaymentRecord } from '@/src/services/ledger/paymentService';
import type { WorkspacePaymentMethod } from '@/src/types/ledger';

const fsMocks = vi.hoisted(() => ({
  setDoc: vi.fn(),
  deleteDoc: vi.fn(),
  clearCustomerContactRecord: vi.fn(),
  doc: vi.fn((...segments: unknown[]) => ({ id: String(segments[segments.length - 1] ?? 'pay_auto') })),
  collection: vi.fn((_db: unknown, ...segments: string[]) => segments.join('/')),
  handleFirestoreError: vi.fn((err: unknown, _op?: string, _path?: string) => {
    throw err;
  }),
}));

vi.mock('firebase/firestore', () => ({
  collection: (dbArg: unknown, ...segments: string[]) => fsMocks.collection(dbArg, ...segments),
  doc: (...args: unknown[]) => fsMocks.doc(...args),
  setDoc: (...args: unknown[]) => fsMocks.setDoc(...args),
  deleteDoc: (...args: unknown[]) => fsMocks.deleteDoc(...args),
  serverTimestamp: () => 'SERVER_TS',
}));

vi.mock('@/src/services/firebase', () => ({
  db: {},
  OperationType: { CREATE: 'create', DELETE: 'delete' },
  handleFirestoreError: (err: unknown, op: string, path: string) =>
    fsMocks.handleFirestoreError(err, op, path),
}));

vi.mock('@/src/services/ledger/customerService', () => ({
  clearCustomerContactRecord: (ctx: LedgerSessionCtx, customerId: string) =>
    fsMocks.clearCustomerContactRecord(ctx, customerId),
}));

function createCtx(methods: WorkspacePaymentMethod[] = []): LedgerSessionCtx {
  return {
    uid: 'uid_1',
    workspaceId: 'ws_1',
    maps: {
      paymentMethods: new Map(methods.map((m) => [m.id, m])),
      payments: new Map([['pay_1', { id: 'pay_1' }]]),
    },
    emitters: {
      payments: vi.fn(),
    },
  } as unknown as LedgerSessionCtx;
}

describe('paymentService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects invalid payment payloads before touching Firestore', async () => {
    const ctx = createCtx();
    await expect(
      createPaymentRecord(ctx, {
        customerId: 'cust_1',
        amountCents: 0,
        paymentDate: '2026-04-10',
        method: 'pix',
        notes: '',
      })
    ).rejects.toThrow();
    expect(fsMocks.setDoc).not.toHaveBeenCalled();
  });

  it('creates payment using configured active methods and clears customer contact record', async () => {
    const ctx = createCtx([
      {
        id: 'pm_pix',
        ownerId: 'uid_1',
        code: 'pix',
        label: 'Pix',
        active: true,
        createdAtMs: 10,
        updatedAtMs: 10,
      },
    ]);
    fsMocks.doc.mockReturnValueOnce({ id: 'pay_new' });
    fsMocks.setDoc.mockResolvedValueOnce(undefined);
    fsMocks.clearCustomerContactRecord.mockResolvedValueOnce(undefined);

    await createPaymentRecord(ctx, {
      customerId: 'cust_1',
      amountCents: 2500,
      paymentDate: '2026-04-10',
      method: 'pix',
      notes: '  Pagamento parcial  ',
    });

    expect(fsMocks.setDoc).toHaveBeenCalledWith(
      { id: 'pay_new' },
      expect.objectContaining({
        ownerId: 'uid_1',
        customerId: 'cust_1',
        amountCents: 2500,
        method: 'pix',
        notes: 'Pagamento parcial',
        createdAt: 'SERVER_TS',
      })
    );
    expect(fsMocks.clearCustomerContactRecord).toHaveBeenCalledWith(ctx, 'cust_1');
  });

  it('deletes payment syncing local cache and delegates Firestore errors on create/delete', async () => {
    const ctx = createCtx();
    fsMocks.doc.mockReturnValueOnce({ id: 'pay_err' });
    fsMocks.setDoc.mockRejectedValueOnce(new Error('permission-denied'));

    await expect(
      createPaymentRecord(ctx, {
        customerId: 'cust_1',
        amountCents: 1000,
        paymentDate: '2026-04-10',
        method: 'dinheiro',
        notes: '',
      })
    ).rejects.toThrow('permission-denied');
    expect(fsMocks.handleFirestoreError).toHaveBeenCalledWith(
      expect.any(Error),
      'create',
      'workspaces/ws_1/payments/pay_err'
    );

    fsMocks.deleteDoc.mockResolvedValueOnce(undefined);
    await deletePaymentRecord(ctx, 'pay_1');
    expect(ctx.maps.payments.has('pay_1')).toBe(false);
    expect(ctx.emitters.payments).toHaveBeenCalledTimes(1);

    fsMocks.deleteDoc.mockRejectedValueOnce(new Error('delete-denied'));
    await expect(deletePaymentRecord(ctx, 'pay_2')).rejects.toThrow('delete-denied');
    expect(fsMocks.handleFirestoreError).toHaveBeenCalledWith(
      expect.any(Error),
      'delete',
      'workspaces/ws_1/payments/pay_2'
    );
  });
});
