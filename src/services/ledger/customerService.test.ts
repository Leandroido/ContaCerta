import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createCustomerRecord, updateCustomerRecord } from '@/src/services/ledger/customerService';
import type { LedgerSessionCtx } from '@/src/services/ledger/ledgerTypes';
import type { Customer } from '@/src/types/ledger';

const fsMocks = vi.hoisted(() => ({
  setDoc: vi.fn(),
  updateDoc: vi.fn(),
  doc: vi.fn((...segments: unknown[]) => ({ id: String(segments[segments.length - 1] ?? 'cust_auto') })),
  collection: vi.fn((_db: unknown, ...segments: string[]) => segments.join('/')),
  handleFirestoreError: vi.fn((err: unknown, _op?: string, _path?: string) => {
    throw err;
  }),
}));

vi.mock('firebase/firestore', () => ({
  collection: (dbArg: unknown, ...segments: string[]) => fsMocks.collection(dbArg, ...segments),
  doc: (...args: unknown[]) => fsMocks.doc(...args),
  setDoc: (...args: unknown[]) => fsMocks.setDoc(...args),
  updateDoc: (...args: unknown[]) => fsMocks.updateDoc(...args),
  serverTimestamp: () => 'SERVER_TS',
}));

vi.mock('@/src/services/firebase', () => ({
  db: {},
  OperationType: { CREATE: 'create', UPDATE: 'update' },
  handleFirestoreError: (err: unknown, op: string, path: string) =>
    fsMocks.handleFirestoreError(err, op, path),
}));

function createCtx(initialCustomers: Customer[] = []): LedgerSessionCtx {
  return {
    uid: 'uid_1',
    workspaceId: 'ws_1',
    maps: {
      customers: new Map(initialCustomers.map((c) => [c.id, c])),
    },
    emitters: {
      customers: vi.fn(),
    },
  } as unknown as LedgerSessionCtx;
}

describe('customerService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects invalid customer input before calling Firestore', async () => {
    const ctx = createCtx();
    await expect(
      createCustomerRecord(ctx, {
        name: ' ',
        phone: '',
        document: '',
        address: '',
        notes: '',
        creditLimitCents: 0,
      })
    ).rejects.toThrow();

    await expect(
      updateCustomerRecord(ctx, 'cust_1', {
        name: '',
        phone: '',
        document: '',
        address: '',
        notes: '',
        creditLimitCents: 0,
      })
    ).rejects.toThrow();

    expect(fsMocks.setDoc).not.toHaveBeenCalled();
    expect(fsMocks.updateDoc).not.toHaveBeenCalled();
  });

  it('creates and updates customer syncing local cache when present', async () => {
    const ctx = createCtx();
    fsMocks.doc.mockReturnValueOnce({ id: 'cust_new' });
    fsMocks.setDoc.mockResolvedValueOnce(undefined);

    const createdId = await createCustomerRecord(ctx, {
      name: '  Maria Souza  ',
      phone: '11999990000',
      document: '',
      address: '',
      notes: 'VIP',
      creditLimitCents: 30000,
    });
    expect(createdId).toBe('cust_new');
    expect(ctx.maps.customers.get('cust_new')?.name).toBe('Maria Souza');
    expect(ctx.emitters.customers).toHaveBeenCalledTimes(1);

    fsMocks.updateDoc.mockResolvedValueOnce(undefined);
    await updateCustomerRecord(ctx, 'cust_new', {
      name: 'Maria S. Lima',
      phone: '11988887777',
      document: '',
      address: 'Rua B',
      notes: '',
      creditLimitCents: 50000,
    });
    expect(ctx.maps.customers.get('cust_new')).toMatchObject({
      name: 'Maria S. Lima',
      creditLimitCents: 50000,
    });
    expect(ctx.emitters.customers).toHaveBeenCalledTimes(2);

    fsMocks.updateDoc.mockResolvedValueOnce(undefined);
    await updateCustomerRecord(ctx, 'cust_missing', {
      name: 'Sem Cache',
      phone: '',
      document: '',
      address: '',
      notes: '',
      creditLimitCents: 0,
    });
    expect(ctx.emitters.customers).toHaveBeenCalledTimes(2);
  });

  it('delegates Firestore errors to handleFirestoreError on create and update', async () => {
    const ctx = createCtx();
    fsMocks.doc.mockReturnValueOnce({ id: 'cust_err' });
    fsMocks.setDoc.mockRejectedValueOnce(new Error('create-denied'));

    await expect(
      createCustomerRecord(ctx, {
        name: 'Cliente Erro',
        phone: '',
        document: '',
        address: '',
        notes: '',
        creditLimitCents: 0,
      })
    ).rejects.toThrow('create-denied');
    expect(fsMocks.handleFirestoreError).toHaveBeenCalledWith(
      expect.any(Error),
      'create',
      'workspaces/ws_1/customers/cust_err'
    );

    fsMocks.updateDoc.mockRejectedValueOnce(new Error('update-denied'));
    await expect(
      updateCustomerRecord(ctx, 'cust_1', {
        name: 'Cliente Erro',
        phone: '',
        document: '',
        address: '',
        notes: '',
        creditLimitCents: 0,
      })
    ).rejects.toThrow('update-denied');
    expect(fsMocks.handleFirestoreError).toHaveBeenCalledWith(
      expect.any(Error),
      'update',
      'workspaces/ws_1/customers/cust_1'
    );
  });
});
