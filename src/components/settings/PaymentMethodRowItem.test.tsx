import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PaymentMethodRowItem } from './PaymentMethodRowItem';
import type { WorkspacePaymentMethod } from '@/src/types/ledger';

const sampleMethod: WorkspacePaymentMethod = {
  id: 'pm-1',
  ownerId: 'ws-1',
  code: 'pix',
  label: 'PIX Instantâneo',
  active: true,
  createdAtMs: 1,
  updatedAtMs: 1,
};

describe('PaymentMethodRowItem', () => {
  it('renderiza contagem de uso e aciona início de edição', async () => {
    const user = userEvent.setup();
    const onStartEdit = vi.fn();

    render(
      <PaymentMethodRowItem
        pm={sampleMethod}
        usedPaymentsCount={2}
        canEditCatalogs={true}
        isEditing={false}
        isDeleting={false}
        saving={false}
        editLabel=""
        onEditLabelChange={vi.fn()}
        editCode=""
        onEditCodeChange={vi.fn()}
        editActive={true}
        onEditActiveChange={vi.fn()}
        onStartEdit={onStartEdit}
        onCancelEdit={vi.fn()}
        onSaveEdit={vi.fn(async () => {})}
        onRequestDelete={vi.fn()}
        onCancelDelete={vi.fn()}
        onConfirmDelete={vi.fn(async () => {})}
      />
    );

    expect(screen.getByText('2 pagamentos registrados')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /editar forma de pagamento pix/i }));
    expect(onStartEdit).toHaveBeenCalledTimes(1);
  });

  it('bloqueia edição do código quando há pagamentos vinculados e confirma exclusão', async () => {
    const user = userEvent.setup();
    const onSaveEdit = vi.fn(async () => {});

    const { rerender } = render(
      <PaymentMethodRowItem
        pm={sampleMethod}
        usedPaymentsCount={1}
        canEditCatalogs={true}
        isEditing={true}
        isDeleting={false}
        saving={false}
        editLabel="PIX"
        onEditLabelChange={vi.fn()}
        editCode="pix"
        onEditCodeChange={vi.fn()}
        editActive={true}
        onEditActiveChange={vi.fn()}
        onStartEdit={vi.fn()}
        onCancelEdit={vi.fn()}
        onSaveEdit={onSaveEdit}
        onRequestDelete={vi.fn()}
        onCancelDelete={vi.fn()}
        onConfirmDelete={vi.fn(async () => {})}
      />
    );

    expect(screen.getByDisplayValue('pix')).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Salvar' }));
    expect(onSaveEdit).toHaveBeenCalledTimes(1);

    const onConfirmDelete = vi.fn(async () => {});
    rerender(
      <PaymentMethodRowItem
        pm={sampleMethod}
        usedPaymentsCount={0}
        canEditCatalogs={true}
        isEditing={false}
        isDeleting={true}
        saving={false}
        editLabel="PIX"
        onEditLabelChange={vi.fn()}
        editCode="pix"
        onEditCodeChange={vi.fn()}
        editActive={true}
        onEditActiveChange={vi.fn()}
        onStartEdit={vi.fn()}
        onCancelEdit={vi.fn()}
        onSaveEdit={onSaveEdit}
        onRequestDelete={vi.fn()}
        onCancelDelete={vi.fn()}
        onConfirmDelete={onConfirmDelete}
      />
    );

    await user.click(screen.getByRole('button', { name: 'Confirmar' }));
    expect(onConfirmDelete).toHaveBeenCalledTimes(1);
  });
});
