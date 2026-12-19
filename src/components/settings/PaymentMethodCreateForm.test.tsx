import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PaymentMethodCreateForm } from './PaymentMethodCreateForm';

describe('PaymentMethodCreateForm', () => {
  it('envia o formulário de criação ao clicar em Adicionar', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn(async (e: React.FormEvent) => {
      e.preventDefault();
    });

    render(
      <PaymentMethodCreateForm
        label="PIX"
        onLabelChange={vi.fn()}
        code="pix"
        onCodeChange={vi.fn()}
        active={true}
        onActiveChange={vi.fn()}
        saving={false}
        onSubmit={onSubmit}
      />
    );

    await user.click(screen.getByRole('button', { name: 'Adicionar' }));
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });
});
