import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { LedgerSessionCtx } from '@/src/services/ledger/ledgerTypes';
import type { Customer } from '@/src/types/ledger';

const mocks = vi.hoisted(() => ({
  doc: vi.fn((_db: unknown, ...segs: string[]) => ({ path: segs.join('/') })),
  getDoc: vi.fn(),
  deleteDoc: vi.fn(),
  mapCustomerDoc: vi.fn(),
  handleFirestoreError: vi.fn((err: unknown) => {
    throw err;
  }),
}));

vi.mock('firebase/firestore', () => ({
  doc: mocks.doc,
  getDoc: mocks.getDoc,
  deleteDoc: mocks.deleteDoc,
}));

vi.mock('@/src/services/firebase', () => ({
  db: {},
  OperationType: { DELETE: 'delete' },
  handleFirestoreError: mocks.handleFirestoreError,
}));

vi.mock('@/src/services/firestoreMappers', () => ({
  mapCustomerDoc: mocks.mapCustomerDoc,
}));

import { deleteCustomerRecord, resolveCustomerForSale } from './customerLookupAndDelete';

const customer: Customer = {
  id: 'c-1',
  ownerId: 'ws-1',
  name: 'Maria',
  phone: '11999999999',
  document: '',
  address: '',
  notes: '',
  creditLimitCents: 0,
  createdAtMs: 1,
  updatedAtMs: 1,
};

describe('customerLookupAndDelete', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('busca cliente no Firestore quando ausente do cache local e armazena no mapa', async () => {
    const emitCustomers = vi.fn();
    const ctx = {
      workspaceId: 'ws-1',
      uid: 'u-1',
      maps: { customers: new Map() },
      emitters: { customers: emitCustomers },
    } as unknown as LedgerSessionCtx;

    mocks.getDoc.mockResolvedValueOnce({ exists: () => true });
    mocks.mapCustomerDoc.mockReturnValueOnce(customer);

    const found = await resolveCustomerForSale(ctx, 'c-1');
    expect(found).toEqual(customer);
    expect(ctx.maps.customers.get('c-1')).toEqual(customer);
    expect(emitCustomers).toHaveBeenCalledTimes(1);
  });

  it('exclui cliente do Firestore e remove do cache local', async () => {
    const emitCustomers = vi.fn();
    const ctx = {
      workspaceId: 'ws-1',
      uid: 'u-1',
      maps: { customers: new Map([['c-1', customer]]) },
      emitters: { customers: emitCustomers },
    } as unknown as LedgerSessionCtx;

    await deleteCustomerRecord(ctx, 'c-1');

    expect(mocks.deleteDoc).toHaveBeenCalledWith({ path: 'workspaces/ws-1/customers/c-1' });
    expect(ctx.maps.customers.has('c-1')).toBe(false);
    expect(emitCustomers).toHaveBeenCalledTimes(1);
  });

  it('retorna cache local sem consultar Firestore e retorna null se doc não existir ou falhar', async () => {
    const emitCustomers = vi.fn();
    const ctx = {
      workspaceId: 'ws-1',
      uid: 'u-1',
      maps: { customers: new Map([['c-1', customer]]) },
      emitters: { customers: emitCustomers },
    } as unknown as LedgerSessionCtx;

    const cached = await resolveCustomerForSale(ctx, 'c-1');
    expect(cached).toEqual(customer);
    expect(mocks.getDoc).not.toHaveBeenCalled();

    mocks.getDoc.mockResolvedValueOnce({ exists: () => false });
    expect(await resolveCustomerForSale(ctx, 'c-missing')).toBeNull();

    mocks.getDoc.mockRejectedValueOnce(new Error('offline'));
    expect(await resolveCustomerForSale(ctx, 'c-err')).toBeNull();
  });

  it('encaminha erro ao handleFirestoreError quando deleteDoc falha', async () => {
    const ctx = {
      workspaceId: 'ws-1',
      uid: 'u-1',
      maps: { customers: new Map([['c-1', customer]]) },
      emitters: { customers: vi.fn() },
    } as unknown as LedgerSessionCtx;

    mocks.deleteDoc.mockRejectedValueOnce(new Error('permission-denied'));

    await expect(deleteCustomerRecord(ctx, 'c-1')).rejects.toThrow('permission-denied');
    expect(mocks.handleFirestoreError).toHaveBeenCalledWith(
      expect.any(Error),
      'delete',
      'workspaces/ws-1/customers/c-1'
    );
  });
});
