import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PaymentModal } from '@/src/components/PaymentModal';
import type { CustomerBalanceSummary, WorkspacePaymentMethod } from '@/src/types/ledger';

function makeBalance(id: string, name: string, balanceDueCents: number): CustomerBalanceSummary {
  return {
    customer: {
      id,
      ownerId: 'uid_1',
      name,
      phone: '',
      document: '',
      address: '',
      notes: '',
      creditLimitCents: 0,
      createdAtMs: 100,
      updatedAtMs: 100,
    },
    totalPurchasedCents: balanceDueCents,
    totalPaidCents: 0,
    balanceDueCents,
    overdueCents: 0,
    openSalesCount: balanceDueCents > 0 ? 1 : 0,
    itemsCount: 1,
    lastSaleDate: '2026-04-01',
    lastPaymentDate: null,
    nextDueDate: '2026-04-15',
    status: balanceDueCents > 0 ? 'em_dia' : 'quitado',
    creditLimitExceeded: false,
  };
}

const methods: WorkspacePaymentMethod[] = [
  { id: 'pm_pix', ownerId: 'uid_1', code: 'pix', label: 'Pix', active: true, createdAtMs: 1, updatedAtMs: 1 },
  { id: 'pm_cash', ownerId: 'uid_1', code: 'dinheiro', label: 'Dinheiro', active: true, createdAtMs: 1, updatedAtMs: 1 },
];

describe('PaymentModal', () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  it('returns null when closed and auto-fills selected customer balance when opened', () => {
    const balances = [makeBalance('c1', 'Ana', 15000), makeBalance('c2', 'Bruno', 8500)];
    const { rerender } = render(
      <PaymentModal open={false} onClose={vi.fn()} balances={balances} onCreatePayment={vi.fn()} />
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    rerender(
      <PaymentModal
        open
        onClose={vi.fn()}
        balances={balances}
        paymentMethods={methods}
        initialCustomerId="c1"
        onCreatePayment={vi.fn()}
      />
    );

    expect(screen.getByPlaceholderText('Ex.: 100,00')).toHaveValue('150,00');
  });

  it('validates amount, switches customer, displays API errors and submits payment', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const onCreatePayment = vi
      .fn()
      .mockRejectedValueOnce(new Error('Falha ao gravar recebimento.'))
      .mockResolvedValueOnce(undefined);
    const balances = [makeBalance('c1', 'Ana', 15000), makeBalance('c2', 'Bruno', 8500)];

    render(
      <PaymentModal
        open
        onClose={onClose}
        balances={balances}
        paymentMethods={methods}
        onCreatePayment={onCreatePayment}
      />
    );

    const [customerSelect, methodSelect] = screen.getAllByRole('combobox');
    await user.selectOptions(customerSelect, 'c2');
    const amountInput = screen.getByPlaceholderText('Ex.: 100,00');
    expect(amountInput).toHaveValue('85,00');

    await user.clear(amountInput);
    await user.type(amountInput, '0');
    await user.click(screen.getByRole('button', { name: 'Confirmar Recebimento' }));
    expect(await screen.findByText('Informe um valor recebido válido maior que zero.')).toBeInTheDocument();
    expect(onCreatePayment).not.toHaveBeenCalled();

    await user.clear(amountInput);
    await user.type(amountInput, '40,50');
    await user.selectOptions(methodSelect, 'dinheiro');
    await user.type(screen.getByPlaceholderText('Ex.: Abatimento parcial via Pix'), 'Entrada');

    await user.click(screen.getByRole('button', { name: 'Confirmar Recebimento' }));
    expect(await screen.findByText('Falha ao gravar recebimento.')).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Confirmar Recebimento' }));
    await waitFor(() =>
      expect(onCreatePayment).toHaveBeenLastCalledWith(
        expect.objectContaining({
          customerId: 'c2',
          amountCents: 4050,
          method: 'dinheiro',
          notes: 'Entrada',
        })
      )
    );
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
