import { describe, expect, it } from 'vitest';
import { buildCustomerStatement, getReceivableSales } from '@/src/utils/balances/customerStatement';
import type { Customer, Payment, Sale, SaleItem } from '@/src/types/ledger';

describe('customerStatement', () => {
  it('monta extrato com saldo acumulado cronológico e filtra vendas a receber', () => {
    const customer: Customer = {
      id: 'c1', ownerId: 'u1', name: 'Carlos', phone: '', address: '', document: '', notes: '',
      creditLimitCents: 0, createdAtMs: 1, updatedAtMs: 1,
    };
    const sales: Sale[] = [
      { id: 's1', ownerId: 'u1', customerId: 'c1', customerNameSnapshot: 'Carlos', saleDate: '2026-02-01', dueDate: '2026-02-10', totalCents: 1000, itemCount: 1, notes: '', status: 'open', createdAtMs: 1, updatedAtMs: 1 },
      { id: 's2', ownerId: 'u1', customerId: 'c1', customerNameSnapshot: 'Carlos', saleDate: '2026-02-05', dueDate: '2026-02-20', totalCents: 600, itemCount: 1, notes: '', status: 'open', createdAtMs: 2, updatedAtMs: 2 },
    ];
    const items: SaleItem[] = [
      { id: 'si1', ownerId: 'u1', saleId: 's1', customerId: 'c1', productId: 'p1', productNameSnapshot: 'Bolo', unitSnapshot: 'un', quantity: 1, unitPriceCents: 1000, subtotalCents: 1000, saleDate: '2026-02-01', dueDate: '2026-02-10', createdAtMs: 1 },
    ];
    const payments: Payment[] = [
      { id: 'pay1', ownerId: 'u1', customerId: 'c1', amountCents: 1000, paymentDate: '2026-02-03', method: 'pix', notes: '', createdAtMs: 1 },
    ];

    const statement = buildCustomerStatement(customer, sales, items, payments, '2026-02-15', '2026-02-15T10:00:00Z');
    expect(statement.ledgerEntries.map((e) => e.runningBalanceCents)).toEqual([1000, 0, 600]);
    expect(getReceivableSales(statement).map((s) => s.id)).toEqual(['s2']);
  });
});
