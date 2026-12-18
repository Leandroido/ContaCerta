import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IngredientQuickHistoryForm } from './IngredientQuickHistoryForm';

function renderForm(overrides: Partial<React.ComponentProps<typeof IngredientQuickHistoryForm>> = {}) {
  const props: React.ComponentProps<typeof IngredientQuickHistoryForm> = {
    unit: 'kg',
    open: false,
    onOpenChange: vi.fn(),
    priceText: '12,50',
    onPriceTextChange: vi.fn(),
    qtyText: '1',
    onQtyTextChange: vi.fn(),
    date: '2026-03-10',
    onDateChange: vi.fn(),
    notes: '',
    onNotesChange: vi.fn(),
    error: null,
    onClearError: vi.fn(),
    saving: false,
    onSubmit: vi.fn(async () => {}),
    ...overrides,
  };
  render(<IngredientQuickHistoryForm {...props} />);
  return props;
}

describe('IngredientQuickHistoryForm', () => {
  it('abre o formulário e limpa erro anterior ao clicar no botão', async () => {
    const user = userEvent.setup();
    const props = renderForm({ open: false });

    await user.click(screen.getByRole('button', { name: /registrar nova cotação/i }));

    expect(props.onOpenChange).toHaveBeenCalledWith(true);
    expect(props.onClearError).toHaveBeenCalledTimes(1);
  });

  it('exibe erro, permite cancelar e submete o formulário aberto', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn(async (e: React.FormEvent) => {
      e.preventDefault();
    });
    const props = renderForm({ open: true, error: 'Valor inválido', onSubmit });

    expect(screen.getByText('Valor inválido')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Salvar Cotação' }));
    expect(onSubmit).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(props.onOpenChange).toHaveBeenCalledWith(false);
  });
});
