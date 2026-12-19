import { describe, expect, it, vi } from 'vitest';
import type { Customer, SaleItem } from '@/src/types/ledger';

vi.mock('firebase/firestore', () => ({
  deleteField: vi.fn(() => '__DELETE__'),
}));

import { toCustomerPayload, toSaleItemPayload } from './restorePayloadsSales';

describe('restorePayloadsSales', () => {
  it('limpa lembretes de contato ausentes ao atualizar cliente', () => {
    const customer: Customer = {
      id: 'c-1',
      ownerId: 'ws-1',
      name: 'Carlos',
      phone: '11999999999',
      document: '',
      address: '',
      notes: '',
      creditLimitCents: 5000,
      createdAtMs: 1,
      updatedAtMs: 1,
    };

    const payload = toCustomerPayload(customer, true);
    expect(payload.lastContactDate).toBe('__DELETE__');
    expect(payload.lastContactNote).toBe('__DELETE__');
  });

  it('preserva custos congelados quando informados no item de venda', () => {
    const item: SaleItem = {
      id: 'si-1',
      ownerId: 'ws-1',
      saleId: 's-1',
      customerId: 'c-1',
      productId: 'p-1',
      productNameSnapshot: 'Pão',
      unitSnapshot: 'un',
      quantity: 3,
      unitPriceCents: 200,
      unitCostCents: 80,
      costSubtotalCents: 240,
      subtotalCents: 600,
      saleDate: '2026-03-10',
      dueDate: '2026-03-20',
      createdAtMs: 1,
    };

    const payload = toSaleItemPayload(item, false);
    expect(payload.unitCostCents).toBe(80);
    expect(payload.costSubtotalCents).toBe(240);
  });
});
