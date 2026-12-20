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

  it('trata falha no envio, limpa persistência ao fechar e zera valor para cliente sem saldo', async () => {
    const onClose = vi.fn();
    const onCreatePayment = vi
      .fn()
      .mockRejectedValueOnce(new Error('Falha na rede'))
      .mockRejectedValueOnce('erro-desconhecido');

    const balancesWithZero: CustomerBalanceSummary[] = [
      { customer: customer1, balanceDueCents: 0 } as CustomerBalanceSummary,
      { customer: customer2, balanceDueCents: 2000 } as CustomerBalanceSummary,
    ];

    const { result } = renderHook(() =>
      usePaymentModalForm({
        open: true,
        onClose,
        balances: balancesWithZero,
        paymentMethods: [],
        onCreatePayment,
      })
    );

    expect(result.current.customerId).toBe('c-2');

    act(() => {
      result.current.handleCustomerChange('c-1');
    });
    expect(result.current.amountText).toBe('');

    act(() => {
      result.current.setAmountText('10,00');
    });

    await act(async () => {
      await result.current.handleSubmit({ preventDefault: vi.fn() } as unknown as React.FormEvent);
    });
    expect(result.current.error).toBe('Falha na rede');
    expect(result.current.submitting).toBe(false);

    await act(async () => {
      await result.current.handleSubmit({ preventDefault: vi.fn() } as unknown as React.FormEvent);
    });
    expect(result.current.error).toBe('Erro ao registrar pagamento.');
    expect(onClose).not.toHaveBeenCalled();

    window.sessionStorage.setItem(
      'contacerta:form:payment',
      JSON.stringify({ customerId: 'c-1', amountText: '5,00', paymentDate: '2026-04-01', method: 'dinheiro', notes: 'Ok' })
    );
    act(() => {
      result.current.handleClose();
    });
    expect(window.sessionStorage.getItem('contacerta:form:payment')).toBeNull();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('restaura formulário salvo em sessionStorage ao abrir o modal', () => {
    window.sessionStorage.setItem(
      'contacerta:form:payment',
      JSON.stringify({
        customerId: 'c-2',
        amountText: '99,90',
        paymentDate: '2026-04-10',
        method: 'dinheiro',
        notes: 'Rascunho salvo',
      })
    );

    const { result } = renderHook(() =>
      usePaymentModalForm({
        open: true,
        onClose: vi.fn(),
        balances,
        paymentMethods: [],
        onCreatePayment: vi.fn(),
      })
    );

    expect(result.current.customerId).toBe('c-2');
    expect(result.current.amountText).toBe('99,90');
    expect(result.current.paymentDate).toBe('2026-04-10');
    expect(result.current.method).toBe('dinheiro');
    expect(result.current.notes).toBe('Rascunho salvo');
  });

  it('usa primeira forma de pagamento quando pix não existe e ignora snapshot inválido', () => {
    window.sessionStorage.setItem('contacerta:form:payment', JSON.stringify(null));

    const { result } = renderHook(() =>
      usePaymentModalForm({
        open: true,
        onClose: vi.fn(),
        balances: [],
        paymentMethods: [
          { id: 'pm-1', code: 'boleto', label: 'Boleto', active: true, ownerId: 'ws-1', createdAtMs: 1, updatedAtMs: 1 },
        ],
        onCreatePayment: vi.fn(),
      })
    );

    expect(result.current.customerId).toBe('');
    expect(result.current.amountText).toBe('');
    expect(result.current.method).toBe('boleto');
  });
});
