import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useSalesFilters } from '@/src/hooks/useSalesFilters';
import type { CustomerBalanceSummary, Payment, Product, Sale, SaleItem } from '@/src/types/ledger';

const balances: CustomerBalanceSummary[] = [
  {
    customer: {
      id: 'c1',
      ownerId: 'u1',
      name: 'Maria Silva',
      phone: '11999999999',
      document: '',
      address: '',
      notes: '',
      creditLimitCents: 0,
      createdAtMs: 1,
      updatedAtMs: 1,
    },
    totalPurchasedCents: 10000,
    totalPaidCents: 4000,
    balanceDueCents: 6000,
    overdueCents: 0,
    openSalesCount: 1,
    itemsCount: 2,
    lastSaleDate: '2026-03-10',
    lastPaymentDate: '2026-03-11',
    nextDueDate: '2026-04-10',
    status: 'em_dia',
    creditLimitExceeded: false,
  },
  {
    customer: {
      id: 'c2',
      ownerId: 'u1',
      name: 'João Souza',
      phone: '11888888888',
      document: '',
      address: '',
      notes: '',
      creditLimitCents: 0,
      createdAtMs: 2,
      updatedAtMs: 2,
    },
    totalPurchasedCents: 5000,
    totalPaidCents: 5000,
    balanceDueCents: 0,
    overdueCents: 0,
    openSalesCount: 0,
    itemsCount: 0,
    lastSaleDate: '2026-03-12',
    lastPaymentDate: '2026-03-12',
    nextDueDate: null,
    status: 'quitado',
    creditLimitExceeded: false,
  },
];

const products: Product[] = [];
const sales: Sale[] = [
  {
    id: 's1',
    ownerId: 'u1',
    customerId: 'c1',
    customerNameSnapshot: 'Maria Silva',
    saleDate: '2026-03-10',
    dueDate: '2026-04-10',
    totalCents: 10000,
    itemCount: 1,
    status: 'open',
    notes: '',
    createdAtMs: 1,
    updatedAtMs: 1,
  },
  {
    id: 's2',
    ownerId: 'u1',
    customerId: 'c2',
    customerNameSnapshot: 'João Souza',
    saleDate: '2026-03-12',
    dueDate: '2026-04-12',
    totalCents: 5000,
    itemCount: 1,
    status: 'open',
    notes: '',
    createdAtMs: 2,
    updatedAtMs: 2,
  },
];

const saleItems: SaleItem[] = [
  {
    id: 'si1',
    ownerId: 'u1',
    saleId: 's1',
    customerId: 'c1',
    productId: 'p1',
    productNameSnapshot: 'Bolo de Cenoura',
    unitSnapshot: 'un',
    quantity: 2,
    unitPriceCents: 5000,
    subtotalCents: 10000,
    unitCostCents: 2000,
    costSubtotalCents: 4000,
    saleDate: '2026-03-10',
    dueDate: '2026-04-10',
    createdAtMs: 1,
  },
];

const payments: Payment[] = [
  {
    id: 'pay1',
    ownerId: 'u1',
    customerId: 'c1',
    amountCents: 4000,
    paymentDate: '2026-03-11',
    method: 'pix',
    notes: '',
    createdAtMs: 1,
  },
];

function createOptions() {
  return {
    balances,
    products,
    sales,
    saleItems,
    payments,
    onCancelSale: vi.fn().mockResolvedValue(undefined),
    onDeleteSale: vi.fn().mockResolvedValue(undefined),
    onDeletePayment: vi.fn().mockResolvedValue(undefined),
  };
}

describe('useSalesFilters', () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  it('restaura filtros persistidos em sessionStorage ao montar', () => {
    sessionStorage.setItem(
      'contacerta:nav:sales_filters',
      JSON.stringify({
        tab: 'payments',
        periodPreset: 'custom',
        periodStartDate: '2026-02-01',
        periodEndDate: '2026-02-28',
        selectedCustomerId: 'c1',
        customerFilterQuery: 'Maria',
        search: 'Bolo',
      })
    );

    const { result } = renderHook(() => useSalesFilters(createOptions()));

    expect(result.current.tab).toBe('payments');
    expect(result.current.periodPreset).toBe('custom');
    expect(result.current.effectivePeriodStart).toBe('2026-02-01');
    expect(result.current.effectivePeriodEnd).toBe('2026-02-28');
    expect(result.current.selectedCustomerId).toBe('c1');
    expect(result.current.customerFilterQuery).toBe('Maria');
    expect(result.current.search).toBe('Bolo');
    expect(result.current.selectedCustomerSummaryForFilter?.customer.id).toBe('c1');
    expect(result.current.filteredSales).toHaveLength(0);
    expect(result.current.filteredItems).toHaveLength(1);
    expect(result.current.filteredPayments).toHaveLength(0);

    act(() => {
      result.current.setSearch('');
    });
    expect(result.current.filteredPayments).toHaveLength(1);
  });

  it('ignora payload inválido salvo em sessionStorage', () => {
    sessionStorage.setItem('contacerta:nav:sales_filters', JSON.stringify(null));

    const { result } = renderHook(() => useSalesFilters(createOptions()));

    expect(result.current.tab).toBe('sales');
    expect(result.current.periodPreset).toBe('current_month');
  });

  it('atualiza intervalo ao selecionar preset de período', () => {
    const { result } = renderHook(() => useSalesFilters(createOptions()));

    act(() => {
      result.current.handleSelectPeriodPreset('3m');
    });

    expect(result.current.periodPreset).toBe('3m');
    expect(result.current.effectivePeriodStart <= result.current.effectivePeriodEnd).toBe(true);
  });

  it('ajusta automaticamente data final/inicial ao alterar intervalo customizado', () => {
    const { result } = renderHook(() => useSalesFilters(createOptions()));

    act(() => {
      result.current.handleCustomPeriodDateChange('start', '2026-03-10');
    });
    act(() => {
      result.current.handleCustomPeriodDateChange('end', '2026-03-15');
    });

    expect(result.current.periodPreset).toBe('custom');
    expect(result.current.effectivePeriodStart).toBe('2026-03-10');
    expect(result.current.effectivePeriodEnd).toBe('2026-03-15');

    act(() => {
      result.current.handleCustomPeriodDateChange('start', '2026-03-20');
    });
    expect(result.current.effectivePeriodStart).toBe('2026-03-20');
    expect(result.current.effectivePeriodEnd).toBe('2026-03-20');

    act(() => {
      result.current.handleCustomPeriodDateChange('end', '2026-03-05');
    });
    expect(result.current.effectivePeriodStart).toBe('2026-03-05');
    expect(result.current.effectivePeriodEnd).toBe('2026-03-05');
  });
});
