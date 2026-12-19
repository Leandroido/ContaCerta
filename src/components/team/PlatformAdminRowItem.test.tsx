import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PlatformAdminRowItem } from './PlatformAdminRowItem';
import type { PlatformAdmin } from '@/src/types/ledger';

const admin: PlatformAdmin = {
  id: 'adm-1',
  ownerId: 'u-1',
  email: 'master@contacerta.app',
  label: 'Operação',
  createdAtMs: 1,
  updatedAtMs: 1,
};

describe('PlatformAdminRowItem', () => {
  it('exibe dados do administrador e permite iniciar edição', async () => {
    const user = userEvent.setup();
    const onStartEdit = vi.fn();

    render(
      <PlatformAdminRowItem
        admin={admin}
        isBaseMaster={true}
        canUpdate={true}
        canDelete={true}
        isEditing={false}
        isDeleting={false}
        saving={false}
        editEmail=""
        onEditEmailChange={vi.fn()}
        editLabel=""
        onEditLabelChange={vi.fn()}
        onStartEdit={onStartEdit}
        onCancelEdit={vi.fn()}
        onSaveEdit={vi.fn(async () => {})}
        onRequestDelete={vi.fn()}
        onCancelDelete={vi.fn()}
        onConfirmDelete={vi.fn(async () => {})}
      />
    );

    expect(screen.getByText('master@contacerta.app')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /editar administrador/i }));
    expect(onStartEdit).toHaveBeenCalledTimes(1);
  });

  it('salva edição em linha e confirma exclusão quando solicitado', async () => {
    const user = userEvent.setup();
    const onSaveEdit = vi.fn(async () => {});
    const onConfirmDelete = vi.fn(async () => {});

    const { rerender } = render(
      <PlatformAdminRowItem
        admin={admin}
        isBaseMaster={true}
        canUpdate={true}
        canDelete={true}
        isEditing={true}
        isDeleting={false}
        saving={false}
        editEmail="master@contacerta.app"
        onEditEmailChange={vi.fn()}
        editLabel="Operação"
        onEditLabelChange={vi.fn()}
        onStartEdit={vi.fn()}
        onCancelEdit={vi.fn()}
        onSaveEdit={onSaveEdit}
        onRequestDelete={vi.fn()}
        onCancelDelete={vi.fn()}
        onConfirmDelete={onConfirmDelete}
      />
    );

    await user.click(screen.getByRole('button', { name: 'Salvar' }));
    expect(onSaveEdit).toHaveBeenCalledTimes(1);

    rerender(
      <PlatformAdminRowItem
        admin={admin}
        isBaseMaster={true}
        canUpdate={true}
        canDelete={true}
        isEditing={false}
        isDeleting={true}
        saving={false}
        editEmail="master@contacerta.app"
        onEditEmailChange={vi.fn()}
        editLabel="Operação"
        onEditLabelChange={vi.fn()}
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
