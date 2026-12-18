import { describe, expect, it } from 'vitest';
import { allocatePaymentsFIFO } from '@/src/utils/balances/fifoAllocation';
import type { Sale } from '@/src/types/ledger';

function makeSale(id: string, totalCents: number, dueDate: string, saleDate = dueDate): Sale {
  return {
    id, ownerId: 'u1', customerId: 'c1', customerNameSnapshot: 'Cliente', saleDate, dueDate, totalCents,
    itemCount: 1, notes: '', status: 'open', createdAtMs: 1, updatedAtMs: 1,
  };
}

describe('fifoAllocation', () => {
  it('quita vendas mais antigas primeiro e apura atraso e próximo vencimento', () => {
    const res = allocatePaymentsFIFO(
      [makeSale('s2', 1000, '2026-05-20'), makeSale('s1', 800, '2026-05-01')],
      1000,
      '2026-05-10'
    );

    expect(res.saleAllocations.get('s1')).toEqual({ unpaidPortionCents: 0, isOverdue: false });
    expect(res.saleAllocations.get('s2')).toEqual({ unpaidPortionCents: 800, isOverdue: false });
    expect(res.overdueCents).toBe(0);
    expect(res.nextDueDate).toBe('2026-05-20');
  });

  it('marca parcela não paga vencida como atrasada', () => {
    const res = allocatePaymentsFIFO([makeSale('s1', 1000, '2026-05-01')], 300, '2026-05-10');
    expect(res.saleAllocations.get('s1')).toEqual({ unpaidPortionCents: 700, isOverdue: true });
    expect(res.overdueCents).toBe(700);
    expect(res.nextDueDate).toBeNull();
  });
});
