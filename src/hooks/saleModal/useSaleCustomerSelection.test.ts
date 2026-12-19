import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type React from 'react';
import { useSaleCustomerSelection } from '@/src/hooks/saleModal/useSaleCustomerSelection';
import type { CustomerBalanceSummary } from '@/src/types/ledger';

const balances: CustomerBalanceSummary[] = [
  {
    customer: { id: 'c1', ownerId: 'u1', name: 'Ana', phone: '111', document: '', address: '', notes: '', creditLimitCents: 0, createdAtMs: 1, updatedAtMs: 1 },
    totalPurchasedCents: 0, totalPaidCents: 0, balanceDueCents: 0, overdueCents: 0, openSalesCount: 0, itemsCount: 0, lastSaleDate: null, lastPaymentDate: null, nextDueDate: null, status: 'quitado', creditLimitExceeded: false,
  },
  {
    customer: { id: 'c2', ownerId: 'u1', name: 'Bruno', phone: '222', document: '', address: '', notes: '', creditLimitCents: 0, createdAtMs: 1, updatedAtMs: 1 },
    totalPurchasedCents: 0, totalPaidCents: 0, balanceDueCents: 0, overdueCents: 0, openSalesCount: 0, itemsCount: 0, lastSaleDate: null, lastPaymentDate: null, nextDueDate: null, status: 'quitado', creditLimitExceeded: false,
  },
];

describe('useSaleCustomerSelection', () => {
  it('gerencia navegação por teclado, seleção e limpeza de cliente', () => {
    const onClearError = vi.fn();
    const { result } = renderHook(() =>
      useSaleCustomerSelection({
        open: true,
        isEditing: false,
        mergedBalances: balances,
        initialSelectedId: '',
        lastCustomerId: 'c2',
        onClearError,
      })
    );

    expect(result.current.lastCustomerSummary?.customer.id).toBe('c2');

    act(() => {
      result.current.handleCustomerKeyDown({
        key: 'ArrowDown',
        preventDefault: vi.fn(),
      } as unknown as React.KeyboardEvent<HTMLInputElement>);
    });
    expect(result.current.highlightedIndex).toBe(1);

    act(() => {
      result.current.handleCustomerKeyDown({
        key: 'Enter',
        preventDefault: vi.fn(),
      } as unknown as React.KeyboardEvent<HTMLInputElement>);
    });
    expect(result.current.customerId).toBe('c2');
    expect(result.current.customerQuery).toBe('Bruno');
    expect(onClearError).toHaveBeenCalledTimes(1);

    act(() => result.current.handleCustomerInputChange('Bru'));
    expect(result.current.customerId).toBe('');

    act(() => result.current.clearSelectedCustomer());
    expect(result.current.customerQuery).toBe('');
    expect(result.current.customerDropdownOpen).toBe(true);
  });
});
