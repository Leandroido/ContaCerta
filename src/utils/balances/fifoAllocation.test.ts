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

  it('desempata vendas com mesmo vencimento por data de venda e createdAtMs e ignora crédito negativo', () => {
    const olderSale = { ...makeSale('s_old', 500, '2026-05-15', '2026-05-01'), createdAtMs: 10 };
    const sameDateFirst = { ...makeSale('s_a', 500, '2026-05-15', '2026-05-02'), createdAtMs: 1 };
    const sameDateSecond = { ...makeSale('s_b', 500, '2026-05-15', '2026-05-02'), createdAtMs: 2 };

    const res = allocatePaymentsFIFO([sameDateSecond, sameDateFirst, olderSale], 1000, '2026-05-10');
    expect(res.saleAllocations.get('s_old')?.unpaidPortionCents).toBe(0);
    expect(res.saleAllocations.get('s_a')?.unpaidPortionCents).toBe(0);
    expect(res.saleAllocations.get('s_b')?.unpaidPortionCents).toBe(500);

    const noCredit = allocatePaymentsFIFO([makeSale('s_neg', 400, '2026-05-20')], -200, '2026-05-10');
    expect(noCredit.saleAllocations.get('s_neg')?.unpaidPortionCents).toBe(400);
  });
});
