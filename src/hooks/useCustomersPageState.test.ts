import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useCustomersPageState } from '@/src/hooks/useCustomersPageState';
import type { Customer, CustomerBalanceSummary } from '@/src/types/ledger';

function makeCustomerBalance(
  id: string,
  name: string,
  phone: string,
  document: string,
  balanceDueCents: number,
  status: CustomerBalanceSummary['status']
): CustomerBalanceSummary {
  const customer: Customer = {
    id,
    ownerId: 'u1',
    name,
    phone,
    document,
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
    overdueCents: status === 'em_atraso' ? balanceDueCents : 0,
    openSalesCount: balanceDueCents > 0 ? 1 : 0,
    itemsCount: 1,
    lastSaleDate: '2026-04-01',
    lastPaymentDate: null,
    nextDueDate: '2026-04-20',
    status,
    creditLimitExceeded: false,
  };
}

describe('useCustomersPageState', () => {
  it('filtra carteira por abas e busca textual e captura erro na exclusão segura', async () => {
    const balances = [
      makeCustomerBalance('c1', 'Ana Maria', '11911112222', '12345678900', 5000, 'em_dia'),
      makeCustomerBalance('c2', 'João Silva', '11933334444', '98765432100', 3000, 'em_atraso'),
      makeCustomerBalance('c3', 'Beatriz Luz', '11955556666', '', 0, 'quitado'),
    ];
    const onDeleteCustomer = vi.fn().mockRejectedValueOnce(new Error('Cliente possui vendas'));

    const { result } = renderHook(() => useCustomersPageState({ balances, onDeleteCustomer }));

    expect(result.current.filteredBalances).toHaveLength(3);

    act(() => result.current.setFilter('overdue'));
    expect(result.current.filteredBalances.map((b) => b.customer.id)).toEqual(['c2']);

    act(() => {
      result.current.setFilter('settled');
    });
    expect(result.current.filteredBalances.map((b) => b.customer.id)).toEqual(['c3']);

    act(() => {
      result.current.setFilter('all');
      result.current.setSearch('987654');
    });
    expect(result.current.filteredBalances.map((b) => b.customer.id)).toEqual(['c2']);

    act(() => result.current.setConfirmDeleteId('c2'));
    await act(async () => {
      await result.current.handleSafeDelete('c2');
    });
    expect(result.current.actionError).toBe('Cliente possui vendas');
    expect(result.current.confirmDeleteId).toBeNull();
  });
});
