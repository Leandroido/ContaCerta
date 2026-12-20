import React, { createRef, useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { SaleInlineCustomerForm } from '@/src/components/SaleInlineCustomerForm';

function InlineCustomerHarness({
  error = null,
  saving = false,
  onSave = vi.fn(async () => undefined),
  onCancel = vi.fn(),
}: {
  error?: string | null;
  saving?: boolean;
  onSave?: () => Promise<void>;
  onCancel?: () => void;
}) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [document, setDocument] = useState('');
  const [creditLimitText, setCreditLimitText] = useState('');

  return (
    <SaleInlineCustomerForm
      nameInputRef={createRef()}
      name={name}
      onNameChange={setName}
      phone={phone}
      onPhoneChange={setPhone}
      document={document}
      onDocumentChange={setDocument}
      creditLimitText={creditLimitText}
      onCreditLimitTextChange={setCreditLimitText}
      error={error}
      saving={saving}
      onCancel={onCancel}
      onSave={onSave}
    />
  );
}

describe('SaleInlineCustomerForm', () => {
  it('permite preencher dados e salvar via botão ou tecla Enter', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn(async () => undefined);
    const onCancel = vi.fn();

    render(<InlineCustomerHarness onSave={onSave} onCancel={onCancel} />);

    const nameInput = screen.getByPlaceholderText('Ex.: Maria Oliveira');
    await user.type(nameInput, 'Maria Silva');
    await user.type(screen.getByPlaceholderText('Ex.: (11) 99999-0000'), '11999990000');
    await user.type(screen.getByPlaceholderText('Opcional'), '12345678900');
    await user.type(screen.getByPlaceholderText('Ex.: 500,00 (opcional)'), '300,00');

    await user.type(nameInput, '{Enter}');
    expect(onSave).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Salvar e Selecionar' }));
    expect(onSave).toHaveBeenCalledTimes(2);

    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('exibe mensagem de erro e desabilita botão durante salvamento', () => {
    render(<InlineCustomerHarness error="Nome obrigatório." saving={true} />);

    expect(screen.getByText('Nome obrigatório.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Salvando...' })).toBeDisabled();
  });
});
