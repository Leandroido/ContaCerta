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

  it('filtra por cliente e período, agrupa itens repetidos e aplica desempates e fallbacks', () => {
    const sales: Sale[] = [
      ...SALES,
      { ...SALES[0], id: 's_other', customerId: 'c_2', totalCents: 5000 },
      { ...SALES[0], id: 's_out', saleDate: '2026-01-10', totalCents: 3000 },
    ];
    const items: SaleItem[] = [
      ...ITEMS,
      { ...ITEMS[0], id: 'si_dup', productNameSnapshot: '  bolo ', unitSnapshot: 'UN', quantity: 0.5, subtotalCents: 250 },
      { ...ITEMS[0], id: 'si_cancel', saleId: 's_cancel', productNameSnapshot: 'Cancelado' },
      { ...ITEMS[0], id: 'si_other', saleId: 's_other', customerId: 'c_2', productNameSnapshot: 'Outro' },
      { ...ITEMS[0], id: 'si_out', saleDate: '2026-01-10', productNameSnapshot: 'Fora' },
      { ...ITEMS[0], id: 'si_blank', productNameSnapshot: '   ', unitSnapshot: '  ', quantity: 1, subtotalCents: 300 },
      { ...ITEMS[0], id: 'si_tie', productNameSnapshot: 'Alfa', unitSnapshot: 'un', quantity: 1, subtotalCents: 300 },
    ];

    const monthly = buildMonthlySalesSeries(sales, '2026-02-01', '2026-02-28', 'c_1');
    expect(monthly[0]).toMatchObject({ totalCents: 2000, salesCount: 1 });

    const byQty = buildItemQuantitySeries(items, sales, '2026-02-01', '2026-02-28', 'c_1');
    const bolo = byQty.find((p) => p.key === 'bolo__un');
    expect(bolo).toMatchObject({ totalQuantity: 2.5, totalCents: 1250, linesCount: 2 });
    expect(byQty.some((p) => p.name === 'Item sem nome' && p.unit === 'un')).toBe(true);
    expect(byQty.some((p) => p.name === 'Cancelado' || p.name === 'Outro' || p.name === 'Fora')).toBe(false);

    const byRev = buildItemRevenueSeries(items, sales, '2026-02-01', '2026-02-28', 'c_1');
    const alfaIdx = byRev.findIndex((p) => p.name === 'Alfa');
    const blankIdx = byRev.findIndex((p) => p.name === 'Item sem nome');
    expect(alfaIdx).toBeLessThan(blankIdx);
  });
});
