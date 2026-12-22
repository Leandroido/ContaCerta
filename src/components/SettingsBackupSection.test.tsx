import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { SettingsBackupSection } from '@/src/components/SettingsBackupSection';

function renderSection(overrides: Partial<Parameters<typeof SettingsBackupSection>[0]> = {}) {
  const props: Parameters<typeof SettingsBackupSection>[0] = {
    customersCount: 1,
    productsCount: 2,
    ingredientsCount: 1,
    salesCount: 3,
    saleItemsCount: 4,
    paymentsCount: 1,
    hasLargeHistory: false,
    syncingHistory: false,
    canImportBackup: true,
    backupFeedback: null,
    setBackupFeedback: vi.fn(),
    onRefreshHistory: vi.fn().mockResolvedValue(undefined),
    onExportCsv: vi.fn().mockResolvedValue(undefined),
    onExportJson: vi.fn().mockResolvedValue(undefined),
    onExportSql: vi.fn().mockResolvedValue(undefined),
    onOpenImportModal: vi.fn(),
    ...overrides,
  };
  return { ...render(<SettingsBackupSection {...props} />), props };
}

describe('SettingsBackupSection', () => {
  it('aciona exportação CSV/SQL, importação e sincronização com sucesso', async () => {
    const user = userEvent.setup();
    const onLoadOlderHistory = vi.fn().mockResolvedValue(undefined);
    const { props } = renderSection({
      hasLargeHistory: true,
      hasTruncatedHistory: true,
      onLoadOlderHistory,
    });

    expect(screen.getByText(/Modo de histórico grande ativo/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Exportar CSV/i }));
    expect(props.onExportCsv).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: /Exportar JSON/i }));
    expect(props.onExportJson).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: /Exportar SQL/i }));
    expect(props.onExportSql).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: /Importar Backup/i }));
    expect(props.onOpenImportModal).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: /Carregar registros antigos/i }));
    expect(onLoadOlderHistory).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: /Atualizar histórico/i }));
    await waitFor(() => {
      expect(props.setBackupFeedback).toHaveBeenCalledWith({
        type: 'success',
        text: 'Histórico completo sincronizado com a nuvem.',
      });
    });
  });

  it('exibe feedback de erro quando a sincronização falha e oculta importação sem permissão', async () => {
    const user = userEvent.setup();
    const { props } = renderSection({
      canImportBackup: false,
      onRefreshHistory: vi.fn().mockRejectedValue(new Error('Falha de rede')),
      backupFeedback: { type: 'error', text: 'Backup inválido.' },
    });

    expect(screen.queryByRole('button', { name: /Importar Backup/i })).not.toBeInTheDocument();
    expect(screen.getByText('Backup inválido.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Atualizar histórico/i }));
    await waitFor(() => {
      expect(props.setBackupFeedback).toHaveBeenCalledWith({
        type: 'error',
        text: 'Falha de rede',
      });
    });
  });
});
