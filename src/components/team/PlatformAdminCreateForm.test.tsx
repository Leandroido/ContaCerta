import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PlatformAdminCreateForm } from './PlatformAdminCreateForm';

describe('PlatformAdminCreateForm', () => {
  it('submete o formulário ao clicar em Adicionar', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn(async (e: React.FormEvent) => {
      e.preventDefault();
    });

    render(
      <PlatformAdminCreateForm
        email="master@contacerta.app"
        onEmailChange={vi.fn()}
        label="Suporte"
        onLabelChange={vi.fn()}
        saving={false}
        onSubmit={onSubmit}
      />
    );

    await user.click(screen.getByRole('button', { name: 'Adicionar' }));
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });
});
