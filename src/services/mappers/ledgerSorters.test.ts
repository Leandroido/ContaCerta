import { describe, expect, it } from 'vitest';
import {
  sortCustomers,
  sortProducts,
  sortSales,
} from '@/src/services/mappers/ledgerSorters';

describe('ledgerSorters', () => {
  it('ordena produtos e clientes alfabeticamente e vendas da mais recente para a mais antiga', () => {
    const products = sortProducts([
      { id: '2', ownerId: 'u', name: 'Zebra', sku: '', category: '', unit: 'un', unitPriceCents: 0, active: true, showInSales: true, createdAtMs: 1, updatedAtMs: 1 },
      { id: '1', ownerId: 'u', name: 'Amora', sku: '', category: '', unit: 'un', unitPriceCents: 0, active: true, showInSales: true, createdAtMs: 1, updatedAtMs: 1 },
    ]);
    expect(products.map((p) => p.name)).toEqual(['Amora', 'Zebra']);

    const customers = sortCustomers([
      { id: '2', ownerId: 'u', name: 'Bruno', phone: '', document: '', address: '', notes: '', creditLimitCents: 0, createdAtMs: 1, updatedAtMs: 1 },
      { id: '1', ownerId: 'u', name: 'Ana', phone: '', document: '', address: '', notes: '', creditLimitCents: 0, createdAtMs: 1, updatedAtMs: 1 },
    ]);
    expect(customers.map((c) => c.name)).toEqual(['Ana', 'Bruno']);

    const sales = sortSales([
      { id: '1', ownerId: 'u', customerId: 'c1', customerNameSnapshot: 'Ana', saleDate: '2026-01-01', dueDate: '2026-01-01', discountCents: 0, totalCents: 100, itemCount: 1, status: 'open', notes: '', createdAtMs: 1, updatedAtMs: 1 },
      { id: '2', ownerId: 'u', customerId: 'c1', customerNameSnapshot: 'Ana', saleDate: '2026-02-01', dueDate: '2026-02-01', discountCents: 0, totalCents: 100, itemCount: 1, status: 'open', notes: '', createdAtMs: 2, updatedAtMs: 2 },
    ]);
    expect(sales.map((s) => s.id)).toEqual(['2', '1']);
  });
});
