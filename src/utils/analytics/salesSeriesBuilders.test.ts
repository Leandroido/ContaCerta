import { describe, expect, it } from 'vitest';
import type { Sale, SaleItem } from '@/src/types/ledger';
import {
  buildItemQuantitySeries,
  buildItemRevenueSeries,
  buildMonthlySalesSeries,
} from '@/src/utils/analytics/salesSeriesBuilders';

const SALES: Sale[] = [
  {
    id: 's_1',
    ownerId: 'u_1',
    customerId: 'c_1',
    customerNameSnapshot: 'Ana',
    saleDate: '2026-02-05',
    dueDate: '2026-02-10',
    discountCents: 0,
    totalCents: 2000,
    itemCount: 1,
    status: 'open',
    notes: '',
    createdAtMs: 1,
    updatedAtMs: 1,
  },
  {
    id: 's_cancel',
    ownerId: 'u_1',
    customerId: 'c_1',
    customerNameSnapshot: 'Ana',
    saleDate: '2026-02-06',
    dueDate: '2026-02-10',
    discountCents: 0,
    totalCents: 9999,
    itemCount: 1,
    status: 'cancelled',
    notes: '',
    createdAtMs: 2,
    updatedAtMs: 2,
  },
];

const ITEMS: SaleItem[] = [
  {
    id: 'si_1', ownerId: 'u_1', saleId: 's_1', customerId: 'c_1', productId: 'p_1',
    productNameSnapshot: 'Bolo', unitSnapshot: 'un', quantity: 2, unitPriceCents: 500,
    subtotalCents: 1000, saleDate: '2026-02-05', dueDate: '2026-02-10', createdAtMs: 1,
  },
  {
    id: 'si_2', ownerId: 'u_1', saleId: 's_1', customerId: 'c_1', productId: 'p_2',
    productNameSnapshot: 'Doce', unitSnapshot: 'un', quantity: 5, unitPriceCents: 100,
    subtotalCents: 500, saleDate: '2026-02-05', dueDate: '2026-02-10', createdAtMs: 2,
  },
];

describe('salesSeriesBuilders', () => {
  it('ignora vendas canceladas e ordena itens por quantidade e faturamento', () => {
    const monthly = buildMonthlySalesSeries(SALES, '2026-02-01', '2026-02-28');
    expect(monthly[0]?.totalCents).toBe(2000);
    expect(monthly[0]?.salesCount).toBe(1);

    expect(buildItemQuantitySeries(ITEMS, SALES, '2026-02-01', '2026-02-28')[0]?.name).toBe('Doce');
    expect(buildItemRevenueSeries(ITEMS, SALES, '2026-02-01', '2026-02-28')[0]?.name).toBe('Bolo');
  });
});
