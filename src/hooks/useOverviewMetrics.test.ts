import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useOverviewMetrics } from '@/src/hooks/useOverviewMetrics';
import type { Customer, CustomerBalanceSummary } from '@/src/types/ledger';

function makeBalance(
  id: string,
  name: string,
  balanceDueCents: number,
  overdueCents: number,
  status: CustomerBalanceSummary['status']
): CustomerBalanceSummary {
  const customer: Customer = {
    id,
    ownerId: 'u1',
    name,
    phone: '',
    document: '',
    address: '',
    creditLimitCents: 0,
    notes: '',
    createdAtMs: 1000,
    updatedAtMs: 1000,
  };
  return {
    customer,
    totalPurchasedCents: Math.max(0, balanceDueCents),
    totalPaidCents: 0,
    balanceDueCents,
    overdueCents,
    openSalesCount: balanceDueCents > 0 ? 1 : 0,
    itemsCount: 1,
    lastSaleDate: '2026-04-01',
    lastPaymentDate: null,
    nextDueDate: '2026-04-20',
    status,
    creditLimitExceeded: false,
  };
}

describe('useOverviewMetrics', () => {
  it('calcula totais, aplica filtros rápidos/busca por nome e trata erro ao carregar dados de exemplo', async () => {
    const balances = [
      makeBalance('c1', 'Ana Paula', 5000, 0, 'em_dia'),
      makeBalance('c2', 'Bruno Costa', 8000, 3000, 'em_atraso'),
      makeBalance('c3', 'Carla Dias', 0, 0, 'quitado'),
    ];
    const onSeedSampleData = vi.fn().mockRejectedValueOnce(new Error('Falha no seed'));

    const { result } = renderHook(() => useOverviewMetrics({ balances, onSeedSampleData }));

    expect(result.current.totalReceivableCents).toBe(13000);
    expect(result.current.totalOverdueCents).toBe(3000);
    expect(result.current.displayedCustomers.map((b) => b.customer.id)).toEqual(['c1', 'c2']);

    act(() => result.current.setQuickFilter('overdue'));
    expect(result.current.displayedCustomers.map((b) => b.customer.id)).toEqual(['c2']);

    act(() => result.current.setSearchQuery('carla'));
    expect(result.current.isSearching).toBe(true);
    expect(result.current.displayedCustomers.map((b) => b.customer.id)).toEqual(['c3']);

    await act(async () => {
      await result.current.handleSeed();
    });
    expect(result.current.actionError).toBe('Falha no seed');
  });
});
