import { describe, expect, it } from 'vitest';
import type { Sale, SaleItem } from '@/src/types/ledger';
import { summarizeSalesTotals, summarizeSoldItemsTotals } from '@/src/utils/analytics/salesTotalsSummary';

describe('salesTotalsSummary', () => {
  it('totaliza vendas ativas/canceladas e itens com unidades distintas', () => {
    const sales: Sale[] = [
      { id: 's1', ownerId: 'u', customerId: 'c1', customerNameSnapshot: 'A', saleDate: '2026-01-01', dueDate: '2026-01-01', discountCents: 0, totalCents: 1500, itemCount: 1, status: 'open', notes: '', createdAtMs: 1, updatedAtMs: 1 },
      { id: 's2', ownerId: 'u', customerId: 'c1', customerNameSnapshot: 'A', saleDate: '2026-01-02', dueDate: '2026-01-02', discountCents: 0, totalCents: 500, itemCount: 1, status: 'cancelled', notes: '', createdAtMs: 2, updatedAtMs: 2 },
    ];
    const items: SaleItem[] = [
      { id: 'i1', ownerId: 'u', saleId: 's1', customerId: 'c1', productId: 'p1', productNameSnapshot: 'Bolo', unitSnapshot: 'kg', quantity: 1.5, unitPriceCents: 1000, subtotalCents: 1500, saleDate: '2026-01-01', dueDate: '2026-01-01', createdAtMs: 1 },
    ];

    expect(summarizeSalesTotals(sales)).toEqual({ activeCount: 1, cancelledCount: 1, totalCents: 1500 });
    expect(summarizeSoldItemsTotals(items)).toEqual({ linesCount: 1, totalQuantity: 1.5, totalCents: 1500, distinctUnits: ['kg'] });
  });
});
