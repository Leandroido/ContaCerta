import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useSaleCatalogOptions } from '@/src/hooks/saleModal/useSaleCatalogOptions';
import type { CustomerBalanceSummary, Product } from '@/src/types/ledger';

const makeProduct = (id: string, name: string, active = true, showInSales = true): Product => ({
  id,
  ownerId: 'u1',
  name,
  sku: '',
  category: 'Geral',
  unit: 'un',
  unitPriceCents: 100,
  active,
  showInSales,
  createdAtMs: 1,
  updatedAtMs: 1,
});

const makeSummary = (id: string, name: string): CustomerBalanceSummary => ({
  customer: { id, ownerId: 'u1', name, phone: '', document: '', address: '', notes: '', creditLimitCents: 0, createdAtMs: 1, updatedAtMs: 1 },
  totalPurchasedCents: 0,
  totalPaidCents: 0,
  balanceDueCents: 0,
  overdueCents: 0,
  openSalesCount: 0,
  itemsCount: 0,
  lastSaleDate: null,
  lastPaymentDate: null,
  nextDueDate: null,
  status: 'quitado',
  creditLimitExceeded: false,
});

describe('useSaleCatalogOptions', () => {
  it('mescla clientes e produtos criados inline sem duplicar IDs e filtra ativos visíveis em vendas', () => {
    const { result } = renderHook(() =>
      useSaleCatalogOptions({
        balances: [makeSummary('c1', 'Zeca')],
        products: [makeProduct('p1', 'Zebra'), makeProduct('p2', 'Oculto', true, false)],
        categories: [],
        customUnits: [],
        paymentMethods: [],
      })
    );

    expect(result.current.defaultCashMethod).toBe('pix');
    act(() => {
      result.current.setCreatedCustomers([makeSummary('c1', 'Dup'), makeSummary('c2', 'Ana')]);
      result.current.setCreatedProducts([makeProduct('p1', 'Dup'), makeProduct('p3', 'Abacaxi')]);
    });

    expect(result.current.mergedBalances.map((b) => b.customer.id)).toEqual(['c2', 'c1']);
    expect(result.current.mergedProducts.map((p) => p.id)).toEqual(['p3', 'p2', 'p1']);
    expect(result.current.activeProducts.map((p) => p.id)).toEqual(['p3', 'p1']);
  });
});
