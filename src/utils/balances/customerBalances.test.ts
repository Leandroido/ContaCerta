import { describe, expect, it } from 'vitest';
import { computeCustomerBalances } from '@/src/utils/balances/customerBalances';
import type { Customer, Payment, Sale, SaleItem } from '@/src/types/ledger';

describe('customerBalances', () => {
  it('calcula saldo, atraso, crédito, limite excedido e ignora vendas canceladas', () => {
    const customers: Customer[] = [
      {
        id: 'c1', ownerId: 'u1', name: 'Ana', phone: '', address: '', document: '', notes: '',
        creditLimitCents: 500, createdAtMs: 1, updatedAtMs: 1,
      },
      {
        id: 'c2', ownerId: 'u1', name: 'Bruno', phone: '', address: '', document: '', notes: '',
        creditLimitCents: 0, createdAtMs: 1, updatedAtMs: 1,
      },
    ];
    const sales: Sale[] = [
      { id: 's1', ownerId: 'u1', customerId: 'c1', customerNameSnapshot: 'Ana', saleDate: '2026-01-01', dueDate: '2026-01-10', totalCents: 1000, itemCount: 1, notes: '', status: 'open', createdAtMs: 1, updatedAtMs: 1 },
      { id: 's2', ownerId: 'u1', customerId: 'c1', customerNameSnapshot: 'Ana', saleDate: '2026-01-02', dueDate: '2026-01-10', totalCents: 500, itemCount: 1, notes: '', status: 'cancelled', createdAtMs: 2, updatedAtMs: 2 },
    ];
    const saleItems: SaleItem[] = [
      { id: 'si1', ownerId: 'u1', saleId: 's1', customerId: 'c1', productId: 'p1', productNameSnapshot: 'Pão', unitSnapshot: 'un', quantity: 1, unitPriceCents: 1000, subtotalCents: 1000, saleDate: '2026-01-01', dueDate: '2026-01-10', createdAtMs: 1 },
    ];
    const payments: Payment[] = [
      { id: 'p1', ownerId: 'u1', customerId: 'c1', amountCents: 200, paymentDate: '2026-01-05', method: 'pix', notes: '', createdAtMs: 1 },
      { id: 'p2', ownerId: 'u1', customerId: 'c2', amountCents: 300, paymentDate: '2026-01-05', method: 'pix', notes: '', createdAtMs: 1 },
    ];

    const [ana, bruno] = computeCustomerBalances(customers, sales, saleItems, payments, '2026-01-20');
    expect(ana.balanceDueCents).toBe(800);
    expect(ana.overdueCents).toBe(800);
    expect(ana.status).toBe('em_atraso');
    expect(ana.creditLimitExceeded).toBe(true);
    expect(ana.itemsCount).toBe(1);
    expect(bruno.status).toBe('credito');
    expect(bruno.balanceDueCents).toBe(-300);
  });
});
