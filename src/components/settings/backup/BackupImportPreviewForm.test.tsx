import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BackupImportPreviewForm } from './BackupImportPreviewForm';
import type { ParsedWorkspaceBackup } from '@/src/utils/databaseRestore';

const parsedBackup = {
  products: [{ id: 'p-1' }],
  customers: [{ id: 'c-1' }, { id: 'c-2' }],
  sales: [],
  ingredients: [],
  categories: [],
  customUnits: [],
  paymentMethods: [],
  ingredientPriceHistory: [],
  recipeItems: [],
  kitItems: [],
  saleItems: [],
  payments: [],
  warnings: ['Linha ignorada por campo vazio'],
  summary: { totalEntities: 3 },
} as unknown as ParsedWorkspaceBackup;

describe('BackupImportPreviewForm', () => {
  it('exibe quantidades, alterna modo de conflito e confirma importação', async () => {
    const user = userEvent.setup();
    const setImportMode = vi.fn();
    const onConfirm = vi.fn(async () => {});

    render(
      <BackupImportPreviewForm
        fileName="backup-loja.csv"
        parsedBackup={parsedBackup}
        importMode="skip_existing"
        setImportMode={setImportMode}
        importing={false}
        showWarnings={true}
        setShowWarnings={vi.fn()}
        onResetFile={vi.fn()}
        onCancel={vi.fn()}
        onConfirm={onConfirm}
      />
    );

    expect(screen.getByText('backup-loja.csv')).toBeInTheDocument();
    expect(screen.getByText('Linha ignorada por campo vazio')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /atualizar existentes/i }));
    expect(setImportMode).toHaveBeenCalledWith('update_existing');

    await user.click(screen.getByRole('button', { name: 'Confirmar Importação' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });
});
