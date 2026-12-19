import { describe, expect, it } from 'vitest';
import type { Product, Sale, SaleItem } from '@/src/types/ledger';
import { summarizePeriodProfit } from '@/src/utils/analytics/salesProfitSummary';

describe('summarizePeriodProfit', () => {
  it('combina custo congelado no item, custo estimado do produto e itens sem custo', () => {
    const products: Product[] = [
      { id: 'p_est', ownerId: 'u', name: 'Torta', sku: '', category: 'Geral', unit: 'un', unitPriceCents: 2000, costPriceCents: 800, active: true, showInSales: true, createdAtMs: 1, updatedAtMs: 1 },
    ];
    const sales: Sale[] = [
      { id: 's_1', ownerId: 'u', customerId: 'c_1', customerNameSnapshot: 'Ana', saleDate: '2026-02-01', dueDate: '2026-02-10', discountCents: 0, totalCents: 4000, itemCount: 2, status: 'open', notes: '', createdAtMs: 1, updatedAtMs: 1 },
    ];
    const items: SaleItem[] = [
      { id: 'i_1', ownerId: 'u', saleId: 's_1', customerId: 'c_1', productId: 'p_1', productNameSnapshot: 'Bolo', unitSnapshot: 'un', quantity: 1, unitPriceCents: 2000, subtotalCents: 2000, costSubtotalCents: 1000, saleDate: '2026-02-01', dueDate: '2026-02-10', createdAtMs: 1 },
      { id: 'i_2', ownerId: 'u', saleId: 's_1', customerId: 'c_1', productId: 'p_est', productNameSnapshot: 'Torta', unitSnapshot: 'un', quantity: 1, unitPriceCents: 2000, subtotalCents: 2000, saleDate: '2026-02-01', dueDate: '2026-02-10', createdAtMs: 2 },
    ];

    const summary = summarizePeriodProfit(sales, items, products, '2026-02-01', '2026-02-28');
    expect(summary.revenueCents).toBe(4000);
    expect(summary.costCents).toBe(1800);
    expect(summary.profitCents).toBe(2200);
    expect(summary.estimatedItemsCount).toBe(1);
    expect(summary.uncostedItemsCount).toBe(0);
  });

  it('usa costTotalCents quando venda não possui itens carregados e unitCostCents quando não há costSubtotalCents', () => {
    const sales: Sale[] = [
      { id: 's_cost', ownerId: 'u', customerId: 'c1', customerNameSnapshot: 'Ana', saleDate: '2026-02-02', dueDate: '2026-02-10', totalCents: 2000, costTotalCents: 700, itemCount: 1, status: 'open', notes: '', createdAtMs: 1, updatedAtMs: 1 },
      { id: 's_uncost', ownerId: 'u', customerId: 'c1', customerNameSnapshot: 'Ana', saleDate: '2026-02-03', dueDate: '2026-02-10', totalCents: 1000, itemCount: 2, status: 'open', notes: '', createdAtMs: 2, updatedAtMs: 2 },
      { id: 's_unit', ownerId: 'u', customerId: 'c1', customerNameSnapshot: 'Ana', saleDate: '2026-02-04', dueDate: '2026-02-10', totalCents: 1500, itemCount: 1, status: 'open', notes: '', createdAtMs: 3, updatedAtMs: 3 },
      { id: 's_cancel', ownerId: 'u', customerId: 'c1', customerNameSnapshot: 'Ana', saleDate: '2026-02-04', dueDate: '2026-02-10', totalCents: 9000, itemCount: 1, status: 'cancelled', notes: '', createdAtMs: 4, updatedAtMs: 4 },
    ];
    const items: SaleItem[] = [
      { id: 'i_unit', ownerId: 'u', saleId: 's_unit', customerId: 'c1', productId: 'p1', productNameSnapshot: 'Doce', unitSnapshot: 'un', quantity: 3, unitPriceCents: 500, unitCostCents: 200, subtotalCents: 1500, saleDate: '2026-02-04', dueDate: '2026-02-10', createdAtMs: 1 },
    ];

    const summary = summarizePeriodProfit(sales, items, [], '2026-02-01', '2026-02-28', 'c1');
    expect(summary.revenueCents).toBe(4500);
    expect(summary.costCents).toBe(1300);
    expect(summary.uncostedItemsCount).toBe(2);
    expect(summary.salesCount).toBe(3);
  });
});
