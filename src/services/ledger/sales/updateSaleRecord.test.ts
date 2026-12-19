import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { LedgerSessionCtx } from '@/src/services/ledger/ledgerTypes';
import type { Customer, Sale, SaleInput, SaleItem } from '@/src/types/ledger';

const saleUpdateMocks = vi.hoisted(() => ({
  commit: vi.fn().mockResolvedValue(undefined),
  update: vi.fn(),
  set: vi.fn(),
  del: vi.fn(),
  resolveCustomerForSale: vi.fn(),
}));

vi.mock('firebase/firestore', () => ({
  collection: vi.fn((...args: unknown[]) => ({ path: args.slice(1).join('/') })),
  doc: vi.fn((...args: unknown[]) => ({ id: 'doc-id', path: args.slice(1).join('/') })),
  deleteField: vi.fn(() => '__DELETE__'),
  serverTimestamp: vi.fn(() => '__TS__'),
  writeBatch: vi.fn(() => ({
    update: saleUpdateMocks.update,
    set: saleUpdateMocks.set,
    delete: saleUpdateMocks.del,
    commit: saleUpdateMocks.commit,
  })),
}));

vi.mock('@/src/services/firebase', () => ({
  db: {},
  OperationType: { UPDATE: 'update' },
  handleFirestoreError: vi.fn((err: unknown) => {
    throw err;
  }),
}));

vi.mock('@/src/services/ledger/customerService', () => ({
  resolveCustomerForSale: saleUpdateMocks.resolveCustomerForSale,
}));

import { updateCreditSaleRecord } from './updateSaleRecord';

const customer: Customer = {
  id: 'c-1',
  ownerId: 'ws-1',
  name: 'Ana',
  phone: '',
  document: '',
  address: '',
  notes: '',
  creditLimitCents: 0,
  createdAtMs: 1,
  updatedAtMs: 1,
};

const input: SaleInput = {
  customerId: 'c-1',
  saleDate: '2026-03-10',
  dueDate: '2026-03-25',
  discountCents: 0,
  notes: 'Atualizada',
  items: [
    {
      productId: 'p-1',
      productNameSnapshot: 'Torta',
      unitSnapshot: 'un',
      quantity: 1,
      unitPriceCents: 3000,
    },
  ],
};

describe('updateSaleRecord', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    saleUpdateMocks.commit.mockResolvedValue(undefined);
    saleUpdateMocks.resolveCustomerForSale.mockResolvedValue(customer);
  });

  it('rejeita edição quando a venda está cancelada', async () => {
    const cancelledSale: Sale = {
      id: 's-1',
      ownerId: 'ws-1',
      customerId: 'c-1',
      customerNameSnapshot: 'Ana',
      saleDate: '2026-03-01',
      dueDate: '2026-03-10',
      discountCents: 0,
      totalCents: 1000,
      itemCount: 1,
      status: 'cancelled',
      notes: '',
      createdAtMs: 1,
      updatedAtMs: 1,
    };

    const ctx = {
      workspaceId: 'ws-1',
      uid: 'u-1',
      maps: {
        products: new Map(),
        paymentMethods: new Map(),
        sales: new Map([['s-1', cancelledSale]]),
        saleItems: new Map(),
      },
      emitters: { saleItems: vi.fn() },
    } as unknown as LedgerSessionCtx;

    await expect(updateCreditSaleRecord(ctx, 's-1', input)).rejects.toThrow(
      'Vendas canceladas não podem ser editadas.'
    );
  });

  it('substitui itens antigos no lote e atualiza a venda aberta', async () => {
    const openSale: Sale = {
      id: 's-1',
      ownerId: 'ws-1',
      customerId: 'c-1',
      customerNameSnapshot: 'Ana',
      saleDate: '2026-03-01',
      dueDate: '2026-03-10',
      discountCents: 0,
      totalCents: 1000,
      itemCount: 1,
      status: 'open',
      notes: '',
      createdAtMs: 1,
      updatedAtMs: 1,
    };
    const oldItem: SaleItem = {
      id: 'si-old',
      ownerId: 'ws-1',
      saleId: 's-1',
      customerId: 'c-1',
      productId: 'p-1',
      productNameSnapshot: 'Torta',
      unitSnapshot: 'un',
      quantity: 1,
      unitPriceCents: 1000,
      subtotalCents: 1000,
      saleDate: '2026-03-01',
      dueDate: '2026-03-10',
      createdAtMs: 1,
    };
    const emitSaleItems = vi.fn();
    const saleItems = new Map([['si-old', oldItem]]);

    const ctx = {
      workspaceId: 'ws-1',
      uid: 'u-1',
      maps: {
        products: new Map(),
        paymentMethods: new Map(),
        sales: new Map([['s-1', openSale]]),
        saleItems,
      },
      emitters: { saleItems: emitSaleItems },
    } as unknown as LedgerSessionCtx;

    await updateCreditSaleRecord(ctx, 's-1', input);

    expect(saleUpdateMocks.del).toHaveBeenCalledTimes(1);
    expect(saleUpdateMocks.set).toHaveBeenCalledTimes(1);
    expect(saleItems.has('si-old')).toBe(false);
    expect(emitSaleItems).toHaveBeenCalledTimes(1);
  });
});
