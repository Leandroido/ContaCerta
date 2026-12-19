import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useSaleInlineCustomer } from '@/src/hooks/saleModal/useSaleInlineCustomer';

describe('useSaleInlineCustomer', () => {
  it('abre com query preenchida, valida limite de crédito e cria cliente inline', async () => {
    const onCreateCustomer = vi.fn(async () => 'c-new');
    const onCustomerCreated = vi.fn();
    const onSuccessMessage = vi.fn();
    const onCloseDropdown = vi.fn();

    const { result } = renderHook(() =>
      useSaleInlineCustomer({
        onCreateCustomer,
        selectedSummary: null,
        customerQuery: 'Carlos',
        onCloseDropdown,
        onFocusCustomerInput: vi.fn(),
        onCustomerCreated,
        onSuccessMessage,
      })
    );

    act(() => result.current.openNewCustomerForm());
    expect(result.current.showNewCustomerForm).toBe(true);
    expect(result.current.newCustomerName).toBe('Carlos');
    expect(onCloseDropdown).toHaveBeenCalledTimes(1);

    act(() => result.current.setNewCustomerCreditLimitText('invalido'));
    await act(async () => {
      await result.current.handleSaveNewCustomer();
    });
    expect(result.current.newCustomerError).toContain('limite de crédito');
    expect(onCreateCustomer).not.toHaveBeenCalled();

    act(() => result.current.setNewCustomerCreditLimitText('200,00'));
    await act(async () => {
      await result.current.handleSaveNewCustomer();
    });
    expect(onCreateCustomer).toHaveBeenCalledWith(expect.objectContaining({ name: 'Carlos', creditLimitCents: 20000 }));
    expect(onCustomerCreated).toHaveBeenCalledTimes(1);
    expect(onSuccessMessage).toHaveBeenCalledTimes(1);
    expect(result.current.showNewCustomerForm).toBe(false);
  });
});
