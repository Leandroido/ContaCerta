import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Payment } from '@/src/types/ledger';
import { SalesPaymentMobileCard } from './SalesPaymentMobileCard';

const payment: Payment = {
  id: 'pay-1',
  ownerId: 'ws-1',
  customerId: 'c-1',
  amountCents: 3500,
  paymentDate: '2026-03-10',
  method: 'pix',
  notes: 'Sinal',
  createdAtMs: 1,
};

describe('SalesPaymentMobileCard', () => {
  it('exibe valor em reais e aciona fluxo de estorno em duas etapas', async () => {
    const user = userEvent.setup();
    const onRequestDelete = vi.fn();
    const onConfirmDelete = vi.fn(async () => {});

    const { rerender } = render(
      <SalesPaymentMobileCard
        payment={payment}
        customerName="Maria"
        paymentMethods={[]}
        canEdit={true}
        isConfirmingDelete={false}
        onRequestDelete={onRequestDelete}
        onCancelDelete={vi.fn()}
        onConfirmDelete={onConfirmDelete}
      />
    );

    expect(screen.getByText('Maria')).toBeInTheDocument();
    expect(screen.getByText('R$ 35,00')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Estornar' }));
    expect(onRequestDelete).toHaveBeenCalledWith('pay-1');

    rerender(
      <SalesPaymentMobileCard
        payment={payment}
        customerName="Maria"
        paymentMethods={[]}
        canEdit={true}
        isConfirmingDelete={true}
        onRequestDelete={onRequestDelete}
        onCancelDelete={vi.fn()}
        onConfirmDelete={onConfirmDelete}
      />
    );

    await user.click(screen.getByRole('button', { name: 'Confirmar Estorno' }));
    expect(onConfirmDelete).toHaveBeenCalledWith('pay-1');
  });
});
