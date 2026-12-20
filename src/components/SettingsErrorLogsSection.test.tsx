import React, { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { SettingsErrorLogsSection } from '@/src/components/SettingsErrorLogsSection';
import type { AppErrorLogEntry, AppErrorSource } from '@/src/types/ledger';

const SAMPLE_LOG: AppErrorLogEntry = {
  id: 'err_1',
  workspaceId: 'ws_1',
  ownerId: 'uid_1',
  source: 'firestore',
  origin: 'cloud',
  operation: 'sales.create',
  message: 'Permissão negada ao gravar venda',
  path: 'workspaces/ws_1/sales',
  userEmail: 'operador@empresa.com',
  buildId: 'abc123',
  details: 'FirebaseError: permission-denied',
  createdAtMs: Date.UTC(2026, 11, 1, 12, 0, 0),
};

function ErrorLogsHarness({
  mergedErrorLogs = [SAMPLE_LOG],
  filteredErrorLogs = mergedErrorLogs,
  hasActiveWorkspace = true,
  canManageCloudLogs = true,
  copiedErrorLog = false,
  clearingErrorLogs = false,
  errorLogFeedback = null,
  onCopyErrorLogs = vi.fn(async () => undefined),
  onClearErrorLogs = vi.fn(async () => undefined),
  onSearchChange,
  onSourceChange,
}: {
  mergedErrorLogs?: AppErrorLogEntry[];
  filteredErrorLogs?: AppErrorLogEntry[];
  hasActiveWorkspace?: boolean;
  canManageCloudLogs?: boolean;
  copiedErrorLog?: boolean;
  clearingErrorLogs?: boolean;
  errorLogFeedback?: string | null;
  onCopyErrorLogs?: () => Promise<void>;
  onClearErrorLogs?: () => Promise<void>;
  onSearchChange?: (value: string) => void;
  onSourceChange?: (value: 'all' | AppErrorSource) => void;
}) {
  const [errorSearch, setErrorSearch] = useState('');
  const [errorSourceFilter, setErrorSourceFilter] = useState<'all' | AppErrorSource>('all');
  const [expandedErrorIds, setExpandedErrorIds] = useState<Record<string, boolean>>({});

  return (
    <SettingsErrorLogsSection
      hasActiveWorkspace={hasActiveWorkspace}
      canManageCloudLogs={canManageCloudLogs}
      currentBuildId="abc123"
      mergedErrorLogs={mergedErrorLogs}
      filteredErrorLogs={filteredErrorLogs}
      errorSearch={errorSearch}
      setErrorSearch={(val) => {
        setErrorSearch(val);
        onSearchChange?.(val);
      }}
      errorSourceFilter={errorSourceFilter}
      setErrorSourceFilter={(val) => {
        setErrorSourceFilter(val);
        onSourceChange?.(val);
      }}
      expandedErrorIds={expandedErrorIds}
      setExpandedErrorIds={setExpandedErrorIds}
      copiedErrorLog={copiedErrorLog}
      clearingErrorLogs={clearingErrorLogs}
      errorLogFeedback={errorLogFeedback}
      onCopyErrorLogs={onCopyErrorLogs}
      onClearErrorLogs={onClearErrorLogs}
    />
  );
}

describe('SettingsErrorLogsSection', () => {
  it('exibe estado vazio e desabilita botões quando não há erros', () => {
    render(
      <ErrorLogsHarness
        mergedErrorLogs={[]}
        hasActiveWorkspace={false}
        canManageCloudLogs={false}
      />
    );

    expect(screen.getByText('Nenhum erro registrado recentemente.')).toBeInTheDocument();
    expect(screen.getByText(/ocorridas neste dispositivo/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Copiar log' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Limpar log' })).toBeDisabled();
  });

  it('filtra, expande detalhes, copia e limpa logs de erro', async () => {
    const user = userEvent.setup();
    const onCopyErrorLogs = vi.fn(async () => undefined);
    const onClearErrorLogs = vi.fn(async () => undefined);
    const onSearchChange = vi.fn();
    const onSourceChange = vi.fn();

    render(
      <ErrorLogsHarness
        onCopyErrorLogs={onCopyErrorLogs}
        onClearErrorLogs={onClearErrorLogs}
        onSearchChange={onSearchChange}
        onSourceChange={onSourceChange}
        errorLogFeedback="Log limpo com sucesso."
      />
    );

    expect(screen.getByText(/da equipe na empresa ativa/)).toBeInTheDocument();
    expect(screen.getByText('Log limpo com sucesso.')).toBeInTheDocument();

    await user.type(screen.getByPlaceholderText('Buscar por mensagem, caminho ou usuário...'), 'venda');
    expect(onSearchChange).toHaveBeenCalled();

    await user.selectOptions(screen.getByRole('combobox'), 'firestore');
    expect(onSourceChange).toHaveBeenCalledWith('firestore');

    await user.click(screen.getByRole('button', { name: 'Ver detalhes' }));
    expect(screen.getByText('FirebaseError: permission-denied')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Ocultar detalhes' }));
    expect(screen.queryByText('FirebaseError: permission-denied')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Copiar log' }));
    expect(onCopyErrorLogs).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Limpar log' }));
    expect(onClearErrorLogs).toHaveBeenCalledTimes(1);
  });

  it('exibe mensagem de filtro sem resultados e estados de feedback dos botões', () => {
    render(
      <ErrorLogsHarness
        filteredErrorLogs={[]}
        copiedErrorLog={true}
        clearingErrorLogs={true}
      />
    );

    expect(screen.getByText('Nenhum erro encontrado para os filtros selecionados.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Copiado' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Limpando...' })).toBeDisabled();
  });
});
