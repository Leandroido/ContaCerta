import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BackupImportSuccessView } from './BackupImportSuccessView';

describe('BackupImportSuccessView', () => {
  it('exibe os contadores da importação e fecha ao clicar em Concluir', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    render(
      <BackupImportSuccessView
        summary={{ importedCount: 5, updatedCount: 2, skippedCount: 1 }}
        onClose={onClose}
      />
    );

    expect(screen.getByText(/5 registros criados · 2 atualizados · 1 ignorados/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Concluir' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
