import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import type { Customer, CustomerBalanceSummary } from '@/src/types/ledger';
import { usePaymentModalForm } from './usePaymentModalForm';

const customer1: Customer = {
  id: 'c-1',
  ownerId: 'ws-1',
  name: 'Ana',
  phone: '',
  document: '',
  address: '',
  notes: '',
  creditLimitCents: 0,
  createdAtMs: 1,
  updatedAtMs: 1,
};

const customer2: Customer = { ...customer1, id: 'c-2', name: 'Beto' };

const balances: CustomerBalanceSummary[] = [
  { customer: customer1, balanceDueCents: 1500 } as CustomerBalanceSummary,
  { customer: customer2, balanceDueCents: 3250 } as CustomerBalanceSummary,
];

describe('usePaymentModalForm', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
  });

  it('preenche saldo ao trocar cliente e valida valor antes de registrar pagamento', async () => {
    const onCreatePayment = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();

    const { result } = renderHook(() =>
      usePaymentModalForm({
        open: true,
        onClose,
        balances,
        paymentMethods: [],
        initialCustomerId: 'c-1',
        onCreatePayment,
      })
    );

    expect(result.current.amountText).toBe('15,00');

    act(() => {
      result.current.handleCustomerChange('c-2');
    });
    expect(result.current.amountText).toBe('32,50');

    await act(async () => {
      await result.current.handleSubmit({ preventDefault: vi.fn() } as unknown as React.FormEvent);
    });

    expect(onCreatePayment).toHaveBeenCalledWith(
      expect.objectContaining({ customerId: 'c-2', amountCents: 3250, method: 'pix' })
    );
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('exibe erro quando o valor informado é zero ou inválido', async () => {
    const onCreatePayment = vi.fn();
    const { result } = renderHook(() =>
      usePaymentModalForm({
        open: true,
        onClose: vi.fn(),
        balances,
        paymentMethods: [],
        onCreatePayment,
      })
    );

    act(() => {
      result.current.setAmountText('0,00');
    });

    await act(async () => {
      await result.current.handleSubmit({ preventDefault: vi.fn() } as unknown as React.FormEvent);
    });

    expect(result.current.error).toContain('maior que zero');
    expect(onCreatePayment).not.toHaveBeenCalled();
  });
});
