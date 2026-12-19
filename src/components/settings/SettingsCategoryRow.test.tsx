import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ProductCategory } from '@/src/types/ledger';
import { SettingsCategoryRow } from './SettingsCategoryRow';

const category: ProductCategory = {
  id: 'cat-1',
  ownerId: 'ws-1',
  name: 'Doces',
  createdAtMs: 1,
  updatedAtMs: 1,
};

describe('SettingsCategoryRow', () => {
  it('exibe quantidade de produtos vinculados e aciona edição/exclusão', async () => {
    const user = userEvent.setup();
    const onStartEdit = vi.fn();
    const onConfirmDelete = vi.fn(async () => {});

    const { rerender } = render(
      <SettingsCategoryRow
        category={category}
        usageCount={3}
        canEditCatalogs={true}
        savingCategory={false}
        isEditing={false}
        isDeleting={false}
        editCategoryName=""
        onEditNameChange={vi.fn()}
        onStartEdit={onStartEdit}
        onCancelEdit={vi.fn()}
        onSaveEdit={vi.fn(async () => {})}
        onRequestDelete={vi.fn()}
        onCancelDelete={vi.fn()}
        onConfirmDelete={onConfirmDelete}
      />
    );

    expect(screen.getByText('Doces')).toBeInTheDocument();
    expect(screen.getByText('3 produtos vinculados')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Editar categoria Doces' }));
    expect(onStartEdit).toHaveBeenCalledTimes(1);

    rerender(
      <SettingsCategoryRow
        category={category}
        usageCount={3}
        canEditCatalogs={true}
        savingCategory={false}
        isEditing={false}
        isDeleting={true}
        editCategoryName=""
        onEditNameChange={vi.fn()}
        onStartEdit={onStartEdit}
        onCancelEdit={vi.fn()}
        onSaveEdit={vi.fn(async () => {})}
        onRequestDelete={vi.fn()}
        onCancelDelete={vi.fn()}
        onConfirmDelete={onConfirmDelete}
      />
    );

    await user.click(screen.getByRole('button', { name: 'Confirmar' }));
    expect(onConfirmDelete).toHaveBeenCalledWith('cat-1');
  });
});
