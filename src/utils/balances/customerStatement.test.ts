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

  it('ordena múltiplos pagamentos e vendas na mesma data colocando vendas antes e respeitando createdAtMs', () => {
    const customer: Customer = {
      id: 'c1', ownerId: 'u1', name: 'Carlos', phone: '', address: '', document: '', notes: '',
      creditLimitCents: 0, createdAtMs: 1, updatedAtMs: 1,
    };
    const sales: Sale[] = [
      { id: 's1', ownerId: 'u1', customerId: 'c1', customerNameSnapshot: 'Carlos', saleDate: '2026-02-01', dueDate: '2026-02-10', totalCents: 500, itemCount: 1, notes: 'Obs', status: 'open', createdAtMs: 10, updatedAtMs: 10 },
      { id: 's2', ownerId: 'u1', customerId: 'c1', customerNameSnapshot: 'Carlos', saleDate: '2026-02-01', dueDate: '2026-02-10', totalCents: 300, itemCount: 2, notes: '', status: 'open', createdAtMs: 20, updatedAtMs: 20 },
      { id: 's_cancel', ownerId: 'u1', customerId: 'c1', customerNameSnapshot: 'Carlos', saleDate: '2026-02-01', dueDate: '2026-02-10', totalCents: 900, itemCount: 1, notes: '', status: 'cancelled', createdAtMs: 1, updatedAtMs: 1 },
    ];
    const payments: Payment[] = [
      { id: 'p2', ownerId: 'u1', customerId: 'c1', amountCents: 200, paymentDate: '2026-02-01', method: 'pix', notes: 'P2', createdAtMs: 30 },
      { id: 'p1', ownerId: 'u1', customerId: 'c1', amountCents: 100, paymentDate: '2026-02-01', method: 'dinheiro', notes: 'P1', createdAtMs: 5 },
    ];

    const statement = buildCustomerStatement(customer, sales, [], payments, '2026-02-15', '2026-02-15T10:00:00Z');
    expect(statement.ledgerEntries.map((e) => e.id)).toEqual(['sale-s1', 'sale-s2', 'payment-p1', 'payment-p2']);
    expect(statement.ledgerEntries[3].runningBalanceCents).toBe(500);
    expect(statement.payments.map((p) => p.id)).toEqual(['p1', 'p2']);
  });
});
