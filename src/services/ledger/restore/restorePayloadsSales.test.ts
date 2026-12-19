import { describe, expect, it, vi } from 'vitest';
import type { Customer, Payment, Sale, SaleItem } from '@/src/types/ledger';

vi.mock('firebase/firestore', () => ({
  deleteField: vi.fn(() => '__DELETE__'),
}));

import {
  toCustomerPayload,
  toPaymentPayload,
  toSaleItemPayload,
  toSalePayload,
} from './restorePayloadsSales';

describe('restorePayloadsSales', () => {
  it('limpa lembretes de contato ausentes ao atualizar cliente e preserva quando informados', () => {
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

    const cleared = toCustomerPayload(customer, true);
    expect(cleared.lastContactDate).toBe('__DELETE__');
    expect(cleared.lastContactNote).toBe('__DELETE__');

    const preserved = toCustomerPayload(
      { ...customer, lastContactDate: '2026-03-01', lastContactNote: 'Ligação' },
      true
    );
    expect(preserved.lastContactDate).toBe('2026-03-01');
    expect(preserved.lastContactNote).toBe('Ligação');
  });

  it('preserva custos congelados quando informados e remove quando ausentes em atualização', () => {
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

    const updatedWithoutCost = toSaleItemPayload(
      { ...item, unitCostCents: undefined, costSubtotalCents: undefined },
      true
    );
    expect(updatedWithoutCost.unitCostCents).toBe('__DELETE__');
    expect(updatedWithoutCost.costSubtotalCents).toBe('__DELETE__');
  });

  it('converte payloads de venda e pagamento', () => {
    const sale: Sale = {
      id: 's-1',
      ownerId: 'ws-1',
      customerId: 'c-1',
      customerNameSnapshot: 'Carlos',
      saleDate: '2026-03-10',
      dueDate: '2026-03-20',
      discountCents: 100,
      totalCents: 500,
      itemCount: 2,
      status: 'open',
      notes: 'Obs',
      createdAtMs: 1,
      updatedAtMs: 1,
    };
    expect(toSalePayload(sale)).toEqual({
      customerId: 'c-1',
      customerNameSnapshot: 'Carlos',
      saleDate: '2026-03-10',
      dueDate: '2026-03-20',
      discountCents: 100,
      totalCents: 500,
      itemCount: 2,
      notes: 'Obs',
    });

    const payment: Payment = {
      id: 'pay-1',
      ownerId: 'ws-1',
      customerId: 'c-1',
      amountCents: 500,
      paymentDate: '2026-03-15',
      method: 'pix',
      notes: 'Pago',
      createdAtMs: 1,
    };
    expect(toPaymentPayload(payment)).toEqual({
      customerId: 'c-1',
      amountCents: 500,
      paymentDate: '2026-03-15',
      method: 'pix',
      notes: 'Pago',
    });
  });
});
