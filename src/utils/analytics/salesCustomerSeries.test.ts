import { describe, expect, it } from 'vitest';
import type { Sale } from '@/src/types/ledger';
import { buildMonthlySalesByCustomerSeries } from '@/src/utils/analytics/salesCustomerSeries';

describe('buildMonthlySalesByCustomerSeries', () => {
  it('agrupa excedente de clientes em Outros e soma o total geral', () => {
    const sales: Sale[] = [
      { id: 's1', ownerId: 'u', customerId: 'c1', customerNameSnapshot: 'Ana', saleDate: '2026-01-10', dueDate: '2026-01-15', discountCents: 0, totalCents: 3000, itemCount: 1, status: 'open', notes: '', createdAtMs: 1, updatedAtMs: 1 },
      { id: 's2', ownerId: 'u', customerId: 'c2', customerNameSnapshot: 'Beto', saleDate: '2026-01-11', dueDate: '2026-01-15', discountCents: 0, totalCents: 2000, itemCount: 1, status: 'open', notes: '', createdAtMs: 2, updatedAtMs: 2 },
      { id: 's3', ownerId: 'u', customerId: 'c3', customerNameSnapshot: 'Caio', saleDate: '2026-01-12', dueDate: '2026-01-15', discountCents: 0, totalCents: 1000, itemCount: 1, status: 'open', notes: '', createdAtMs: 3, updatedAtMs: 3 },
    ];

    const series = buildMonthlySalesByCustomerSeries(sales, '2026-01-01', '2026-01-31', undefined, 1);
    expect(series.grandTotalCents).toBe(6000);
    expect(series.customers).toHaveLength(2);
    expect(series.customers[1]?.id).toBe('__others__');
    expect(series.customers[1]?.totalCents).toBe(3000);
  });

  it('filtra canceladas e cliente específico, acumula compras e ignora meses sem movimento', () => {
    const sales: Sale[] = [
      { id: 's1', ownerId: 'u', customerId: 'c1', customerNameSnapshot: '  ', saleDate: '2026-01-05', dueDate: '2026-01-15', discountCents: 0, totalCents: 1000, itemCount: 1, status: 'open', notes: '', createdAtMs: 1, updatedAtMs: 1 },
      { id: 's2', ownerId: 'u', customerId: 'c1', customerNameSnapshot: 'Ana', saleDate: '2026-01-20', dueDate: '2026-01-25', discountCents: 0, totalCents: 500, itemCount: 1, status: 'open', notes: '', createdAtMs: 2, updatedAtMs: 2 },
      { id: 's3', ownerId: 'u', customerId: 'c1', customerNameSnapshot: 'Ana', saleDate: '2026-01-22', dueDate: '2026-01-25', discountCents: 0, totalCents: 9999, itemCount: 1, status: 'cancelled', notes: '', createdAtMs: 3, updatedAtMs: 3 },
      { id: 's4', ownerId: 'u', customerId: 'c2', customerNameSnapshot: 'Zeca', saleDate: '2026-01-10', dueDate: '2026-01-15', discountCents: 0, totalCents: 1500, itemCount: 1, status: 'open', notes: '', createdAtMs: 4, updatedAtMs: 4 },
    ];

    const filtered = buildMonthlySalesByCustomerSeries(sales, '2026-01-01', '2026-02-28', 'c1');
    expect(filtered.grandTotalCents).toBe(1500);
    expect(filtered.customers[0]?.name).toBe('Cliente');
    expect(filtered.months[0]?.segments).toHaveLength(1);
    expect(filtered.months[1]?.segments).toHaveLength(0);

    const tied = buildMonthlySalesByCustomerSeries(sales, '2026-01-01', '2026-01-31', 'all');
    expect(tied.customers.map((c) => c.name)).toEqual(['Cliente', 'Zeca']);
  });
});
