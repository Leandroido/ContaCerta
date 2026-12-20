import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { LedgerSessionCtx } from '@/src/services/ledger/ledgerTypes';
import type { Customer, SaleInput } from '@/src/types/ledger';

const saleCreateMocks = vi.hoisted(() => ({
  commit: vi.fn().mockResolvedValue(undefined),
  set: vi.fn(),
  update: vi.fn(),
  resolveCustomerForSale: vi.fn(),
}));

vi.mock('firebase/firestore', () => ({
  collection: vi.fn((...args: unknown[]) => ({ path: args.slice(1).join('/') })),
  doc: vi.fn((...args: unknown[]) => ({ id: 'sale-1', path: args.slice(1).join('/') })),
  deleteField: vi.fn(() => '__DELETE__'),
  serverTimestamp: vi.fn(() => '__TS__'),
  writeBatch: vi.fn(() => ({
    set: saleCreateMocks.set,
    update: saleCreateMocks.update,
    commit: saleCreateMocks.commit,
  })),
}));

vi.mock('@/src/services/firebase', () => ({
  db: {},
  OperationType: { WRITE: 'write' },
  handleFirestoreError: vi.fn((err: unknown) => {
    throw err;
  }),
}));

vi.mock('@/src/services/ledger/customerService', () => ({
  resolveCustomerForSale: saleCreateMocks.resolveCustomerForSale,
}));

import { createCreditSaleRecord } from './createSaleRecord';

const customer: Customer = {
  id: 'c-1',
  ownerId: 'ws-1',
  name: 'João',
  phone: '',
  document: '',
  address: '',
  notes: '',
  creditLimitCents: 0,
  lastContactDate: '2026-03-01',
  createdAtMs: 1,
  updatedAtMs: 1,
};

const validInput: SaleInput = {
  customerId: 'c-1',
  saleDate: '2026-03-10',
  dueDate: '2026-03-20',
  discountCents: 0,
  notes: '',
  cashPayment: { method: 'pix' },
  items: [
    {
      productId: 'p-1',
      productNameSnapshot: 'Pão',
      unitSnapshot: 'un',
      quantity: 2,
      unitPriceCents: 500,
    },
  ],
};

describe('createSaleRecord', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    saleCreateMocks.commit.mockResolvedValue(undefined);
    saleCreateMocks.resolveCustomerForSale.mockResolvedValue(customer);
  });

  it('grava venda à vista com baixa automática e limpa lastContactDate em memória', async () => {
    const emitCustomers = vi.fn();
    const ctx = {
      workspaceId: 'ws-1',
      uid: 'u-1',
      maps: {
        products: new Map(),
        paymentMethods: new Map(),
        customers: new Map([['c-1', customer]]),
      },
      emitters: { customers: emitCustomers },
    } as unknown as LedgerSessionCtx;

    const saleId = await createCreditSaleRecord(ctx, validInput);

    expect(saleId).toBe('sale-1');
    expect(saleCreateMocks.set).toHaveBeenCalledTimes(3);
    expect(saleCreateMocks.commit).toHaveBeenCalledTimes(1);
    expect(emitCustomers).toHaveBeenCalledTimes(1);
    expect(ctx.maps.customers.get('c-1')?.lastContactDate).toBeUndefined();
  });

  it('lança erro quando dados da venda são inválidos ou cliente não é encontrado', async () => {
    const ctx = {
      workspaceId: 'ws-1',
      uid: 'u-1',
      maps: { products: new Map(), paymentMethods: new Map(), customers: new Map() },
      emitters: { customers: vi.fn() },
    } as unknown as LedgerSessionCtx;

    await expect(
      createCreditSaleRecord(ctx, { ...validInput, items: [] })
    ).rejects.toThrow();

    saleCreateMocks.resolveCustomerForSale.mockResolvedValueOnce(null);
    await expect(createCreditSaleRecord(ctx, validInput)).rejects.toThrow(
      'Cliente selecionado não encontrado.'
    );
  });

  it('propaga erro via handleFirestoreError quando o commit falha', async () => {
    saleCreateMocks.commit.mockRejectedValueOnce(new Error('Firebase offline'));
    const ctx = {
      workspaceId: 'ws-1',
      uid: 'u-1',
      maps: { products: new Map(), paymentMethods: new Map(), customers: new Map([['c-1', customer]]) },
      emitters: { customers: vi.fn() },
    } as unknown as LedgerSessionCtx;

    await expect(createCreditSaleRecord(ctx, validInput)).rejects.toThrow('Firebase offline');
  });
});
