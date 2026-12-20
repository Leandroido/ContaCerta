import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { LedgerSessionCtx } from '@/src/services/ledger/ledgerTypes';
import type { Customer } from '@/src/types/ledger';

const mocks = vi.hoisted(() => ({
  doc: vi.fn((_db: unknown, ...segs: string[]) => ({ path: segs.join('/') })),
  updateDoc: vi.fn(),
  deleteField: vi.fn(() => '__DELETE__'),
  serverTimestamp: vi.fn(() => '__TS__'),
  handleFirestoreError: vi.fn((err: unknown) => {
    throw err;
  }),
}));

vi.mock('firebase/firestore', () => ({
  doc: mocks.doc,
  updateDoc: mocks.updateDoc,
  deleteField: mocks.deleteField,
  serverTimestamp: mocks.serverTimestamp,
}));

vi.mock('@/src/services/firebase', () => ({
  db: {},
  OperationType: { UPDATE: 'update' },
  handleFirestoreError: mocks.handleFirestoreError,
}));

import { clearCustomerContactRecord, recordCustomerContactRecord } from './customerContactService';

const baseCustomer: Customer = {
  id: 'c-1',
  ownerId: 'ws-1',
  name: 'João',
  phone: '11999999999',
  document: '',
  address: '',
  notes: '',
  creditLimitCents: 0,
  createdAtMs: 1,
  updatedAtMs: 1,
};

describe('customerContactService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('registra e limpa contato de cobrança atualizando o mapa local e emitindo alteração', async () => {
    const emitCustomers = vi.fn();
    const ctx = {
      workspaceId: 'ws-1',
      uid: 'u-1',
      maps: { customers: new Map([['c-1', { ...baseCustomer }]]) },
      emitters: { customers: emitCustomers },
    } as unknown as LedgerSessionCtx;

    await recordCustomerContactRecord(ctx, 'c-1', '2026-03-10', 'Cobrança via WhatsApp');

    expect(mocks.updateDoc).toHaveBeenCalledWith(
      { path: 'workspaces/ws-1/customers/c-1' },
      expect.objectContaining({ lastContactDate: '2026-03-10' })
    );
    expect(ctx.maps.customers.get('c-1')?.lastContactDate).toBe('2026-03-10');

    await clearCustomerContactRecord(ctx, 'c-1');
    expect(ctx.maps.customers.get('c-1')?.lastContactDate).toBeUndefined();
    expect(emitCustomers).toHaveBeenCalledTimes(2);
  });

  it('ignora cliente inexistente ou sem contato prévio e propaga erro do Firestore', async () => {
    const emitCustomers = vi.fn();
    const ctx = {
      workspaceId: 'ws-1',
      uid: 'u-1',
      maps: { customers: new Map([['c-1', { ...baseCustomer }]]) },
      emitters: { customers: emitCustomers },
    } as unknown as LedgerSessionCtx;

    await recordCustomerContactRecord(ctx, 'missing');
    await clearCustomerContactRecord(ctx, 'c-1');
    expect(mocks.updateDoc).not.toHaveBeenCalled();

    mocks.updateDoc.mockRejectedValueOnce(new Error('denied-record'));
    await expect(recordCustomerContactRecord(ctx, 'c-1', '2026-03-11', 'Nota')).rejects.toThrow('denied-record');

    ctx.maps.customers.set('c-1', { ...baseCustomer, lastContactDate: '2026-03-11' });
    mocks.updateDoc.mockRejectedValueOnce(new Error('denied-clear'));
    await expect(clearCustomerContactRecord(ctx, 'c-1')).rejects.toThrow('denied-clear');
  });
});
