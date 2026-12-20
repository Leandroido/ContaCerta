import { act, renderHook } from '@testing-library/react';
import type React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { useSaleSubmission } from '@/src/hooks/saleModal/useSaleSubmission';
import type { CustomerBalanceSummary, Sale } from '@/src/types/ledger';

const selectedSummary: CustomerBalanceSummary = {
  customer: {
    id: 'cust_1',
    ownerId: 'uid_1',
    name: 'Maria Clara',
    phone: '',
    document: '',
    address: '',
    notes: '',
    creditLimitCents: 0,
    createdAtMs: 10,
    updatedAtMs: 10,
  },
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
};

function makeOpts(overrides: Partial<Parameters<typeof useSaleSubmission>[0]> = {}) {
  return {
    isEditing: false,
    editingSale: null,
    customerId: 'cust_1',
    selectedSummary,
    hasInvalidUnitPrice: false,
    discountInvalid: false,
    discountMode: 'brl' as const,
    saleDate: '2026-04-10',
    dueDate: '2026-04-20',
    isCashSale: false,
    cashMethod: 'pix',
    parsedDiscountCents: 0,
    notes: 'Obs',
    computedItems: [
      { productId: 'prod_1', productNameSnapshot: 'Pão', unitSnapshot: 'un', quantity: 2, unitPriceCents: 500 },
    ],
    totalCents: 1000,
    paymentMethods: [],
    error: null,
    setError: vi.fn(),
    consecutiveSuccess: null,
    setConsecutiveSuccess: vi.fn(),
    onCreateSale: vi.fn(async () => 'sale_1'),
    onUpdateSale: vi.fn(async () => undefined),
    onDeleteSale: vi.fn(async () => undefined),
    onSaleCustomerUsed: vi.fn(),
    onClearPersisted: vi.fn(),
    onClose: vi.fn(),
    onMissingCustomer: vi.fn(),
    onResetAfterConsecutiveSale: vi.fn(),
    ...overrides,
  };
}

describe('useSaleSubmission', () => {
  it('validates missing customer, invalid unit price and invalid percent/BRL discount', async () => {
    const missingOpts = makeOpts({ customerId: '', selectedSummary: null });
    const { result: r1 } = renderHook(() => useSaleSubmission(missingOpts));
    await act(async () => {
      await r1.current.submitSale(false);
    });
    expect(missingOpts.onMissingCustomer).toHaveBeenCalledTimes(1);
    expect(missingOpts.setError).toHaveBeenCalledWith(expect.stringContaining('Busque e selecione um cliente'));

    const priceOpts = makeOpts({ hasInvalidUnitPrice: true });
    const { result: r2 } = renderHook(() => useSaleSubmission(priceOpts));
    await act(async () => {
      await r2.current.submitSale(false);
    });
    expect(priceOpts.setError).toHaveBeenCalledWith(expect.stringContaining('preço unitário válido'));

    const pctOpts = makeOpts({ discountInvalid: true, discountMode: 'percent' });
    const { result: r3 } = renderHook(() => useSaleSubmission(pctOpts));
    await act(async () => {
      await r3.current.submitSale(false);
    });
    expect(pctOpts.setError).toHaveBeenCalledWith(expect.stringContaining('percentual de desconto válido'));
  });

  it('handles consecutive cash sale, normal form submit and API error fallback', async () => {
    const cashOpts = makeOpts({ isCashSale: true, cashMethod: 'pix', totalCents: 2500 });
    const { result } = renderHook(() => useSaleSubmission(cashOpts));

    await act(async () => {
      await result.current.submitSale(true);
    });
    expect(cashOpts.onCreateSale).toHaveBeenCalledWith(
      expect.objectContaining({ dueDate: '2026-04-10', cashPayment: { method: 'pix' } })
    );
    expect(cashOpts.onResetAfterConsecutiveSale).toHaveBeenCalledTimes(1);
    expect(cashOpts.setConsecutiveSuccess).toHaveBeenCalledWith(expect.stringContaining('Venda à vista'));
    expect(cashOpts.onClose).not.toHaveBeenCalled();

    const failOpts = makeOpts({ onCreateSale: vi.fn().mockRejectedValueOnce('raw-failure') });
    const { result: rFail } = renderHook(() => useSaleSubmission(failOpts));
    await act(async () => {
      await rFail.current.handleSubmit({ preventDefault: vi.fn() } as unknown as React.FormEvent);
    });
    expect(failOpts.setError).toHaveBeenCalledWith('Erro ao registrar venda a prazo.');
  });

  it('updates and deletes an existing sale and reports delete errors', async () => {
    const editingSale = { id: 'sale_edit' } as Sale;
    const editOpts = makeOpts({ isEditing: true, editingSale });
    const { result } = renderHook(() => useSaleSubmission(editOpts));

    await act(async () => {
      await result.current.submitSale(false);
    });
    expect(editOpts.onUpdateSale).toHaveBeenCalledWith('sale_edit', expect.any(Object));
    expect(editOpts.onClose).toHaveBeenCalledTimes(1);

    const delOpts = makeOpts({
      isEditing: true,
      editingSale,
      onDeleteSale: vi.fn().mockRejectedValueOnce(new Error('Sem permissão')).mockResolvedValueOnce(undefined),
    });
    const { result: rDel } = renderHook(() => useSaleSubmission(delOpts));

    await act(async () => {
      await rDel.current.handleDelete();
    });
    expect(delOpts.setError).toHaveBeenCalledWith('Sem permissão');
    expect(delOpts.onClose).not.toHaveBeenCalled();

    await act(async () => {
      await rDel.current.handleDelete();
    });
    expect(delOpts.onClearPersisted).toHaveBeenCalledTimes(1);
    expect(delOpts.onClose).toHaveBeenCalledTimes(1);
  });

  it('valida desconto BRL, fecha modal ao salvar venda normal e ignora exclusão vazia', async () => {
    const brlOpts = makeOpts({ discountInvalid: true, discountMode: 'brl' });
    const { result: rBrl } = renderHook(() => useSaleSubmission(brlOpts));
    await act(async () => {
      await rBrl.current.submitSale(false);
    });
    expect(brlOpts.setError).toHaveBeenCalledWith('Informe um valor de desconto válido (ex.: 10,00).');

    const normalOpts = makeOpts();
    const { result: rNorm } = renderHook(() => useSaleSubmission(normalOpts));
    await act(async () => {
      await rNorm.current.submitSale(false);
    });
    expect(normalOpts.onCreateSale).toHaveBeenCalled();
    expect(normalOpts.onClose).toHaveBeenCalledTimes(1);

    const emptyDelOpts = makeOpts({ editingSale: null });
    const { result: rEmptyDel } = renderHook(() => useSaleSubmission(emptyDelOpts));
    await act(async () => {
      await rEmptyDel.current.handleDelete();
    });
    expect(emptyDelOpts.setError).not.toHaveBeenCalled();

    const cashFailOpts = makeOpts({
      isCashSale: true,
      onCreateSale: vi.fn().mockRejectedValueOnce('raw-cash-error'),
    });
    const { result: rCashFail } = renderHook(() => useSaleSubmission(cashFailOpts));
    await act(async () => {
      await rCashFail.current.submitSale(false);
    });
    expect(cashFailOpts.setError).toHaveBeenCalledWith('Erro ao registrar venda à vista.');
  });
});
