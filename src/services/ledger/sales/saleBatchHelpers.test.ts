import { describe, expect, it, vi } from 'vitest';
import type { WriteBatch } from 'firebase/firestore';
import type { LedgerMaps } from '@/src/services/ledger/ledgerTypes';
import type { Customer, Product, SaleInput } from '@/src/types/ledger';

vi.mock('firebase/firestore', () => ({
  collection: vi.fn((...args: unknown[]) => ({ path: args.slice(1).join('/') })),
  doc: vi.fn((...args: unknown[]) => ({ id: 'auto-id', path: args.slice(1).join('/') })),
  deleteField: vi.fn(() => '__DELETE__'),
  serverTimestamp: vi.fn(() => '__TS__'),
}));

vi.mock('@/src/services/firebase', () => ({
  db: {},
}));

import {
  appendCashSalePaymentOps,
  appendSaleItemBatchOps,
  resolveSaleItemsCost,
} from './saleBatchHelpers';

const baseProduct: Product = {
  id: 'p-1',
  ownerId: 'ws-1',
  sku: 'P01',
  name: 'Bolo',
  category: 'Doces',
  unit: 'un',
  unitPriceCents: 2000,
  costPriceCents: 800,
  active: true,
  createdAtMs: 1,
  updatedAtMs: 1,
};

const sampleInput: SaleInput = {
  customerId: 'c-1',
  saleDate: '2026-03-10',
  dueDate: '2026-03-20',
  discountCents: 0,
  notes: 'Entrega manhã',
  items: [
    {
      productId: 'p-1',
      productNameSnapshot: 'Bolo',
      unitSnapshot: 'un',
      quantity: 2,
      unitPriceCents: 2000,
    },
  ],
};

describe('saleBatchHelpers', () => {
  it('resolve custos congelados a partir do produto e gera ops de lote', () => {
    const maps = { products: new Map([['p-1', baseProduct]]) } as unknown as LedgerMaps;
    const costInfo = resolveSaleItemsCost(maps, sampleInput.items);

    expect(costInfo.hasAnyCost).toBe(true);
    expect(costInfo.costTotalCents).toBe(1600);

    const set = vi.fn();
    const batch = { set, update: vi.fn() } as unknown as WriteBatch;
    appendSaleItemBatchOps({
      batch,
      workspaceId: 'ws-1',
      uid: 'u-1',
      saleId: 's-1',
      customerId: 'c-1',
      input: sampleInput,
      costInfo,
    });

    expect(set).toHaveBeenCalledTimes(1);
    expect(set.mock.calls[0][1]).toMatchObject({
      saleId: 's-1',
      subtotalCents: 4000,
      unitCostCents: 800,
      costSubtotalCents: 1600,
    });
  });

  it('registra pagamento à vista e limpa lembrete de contato do cliente', () => {
    const set = vi.fn();
    const update = vi.fn();
    const batch = { set, update } as unknown as WriteBatch;
    const customer: Customer = {
      id: 'c-1',
      ownerId: 'ws-1',
      name: 'Maria',
      phone: '',
      document: '',
      address: '',
      notes: '',
      creditLimitCents: 0,
      lastContactDate: '2026-03-01',
      createdAtMs: 1,
      updatedAtMs: 1,
    };

    const cleared = appendCashSalePaymentOps({
      batch,
      workspaceId: 'ws-1',
      uid: 'u-1',
      customer,
      totalCents: 4000,
      saleDate: '2026-03-10',
      method: 'pix',
      sanitizedNotes: '',
    });

    expect(cleared).toBe(true);
    expect(set).toHaveBeenCalledTimes(1);
    expect(update).toHaveBeenCalledTimes(1);
  });
});
