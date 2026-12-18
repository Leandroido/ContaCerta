import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

vi.mock('@/src/components/SettingsWorkspacesSection', () => ({
  SettingsWorkspacesSection: () => <div>SECAO_EMPRESAS</div>,
}));
vi.mock('@/src/components/settings/SettingsCatalogsContainer', () => ({
  SettingsCatalogsContainer: () => <div>SECAO_CATALOGOS</div>,
}));
vi.mock('@/src/components/settings/SettingsBackupAndLogs', () => ({
  SettingsBackupAndLogs: () => <div>SECAO_BACKUP_LOGS</div>,
}));
vi.mock('@/src/hooks/useSettingsManager', () => ({
  useSettingsManager: () => ({ isAdmin: true, canEditCatalogs: true }),
}));

import { SettingsPage } from '@/src/pages/SettingsPage';
import type { Workspace } from '@/src/types/ledger';

describe('SettingsPage', () => {
  const baseProps = {
    isMaster: true,
    workspaceLogo: null,
    logoSaving: false,
    onUpdateWorkspaceLogo: vi.fn(async () => undefined),
    activeRole: 'admin' as const,
    memberships: [],
    products: [], customers: [], sales: [], saleItems: [], payments: [],
    syncingHistory: false, hasLargeHistory: false,
    onRefreshHistory: vi.fn(async () => undefined),
    onSelectWorkspace: vi.fn(),
    onCreateWorkspace: vi.fn(async () => 'w1'),
    onDeleteWorkspace: vi.fn(async () => undefined),
    onUpdateWorkspaceDetails: vi.fn(async () => undefined),
  };

  it('renderiza estado vazio sem empresa ativa e catálogos quando há empresa', () => {
    const { rerender } = render(<SettingsPage {...baseProps} activeWorkspace={null} />);
    expect(screen.getByText(/nenhuma empresa selecionada/i)).toBeInTheDocument();
    expect(screen.queryByText('SECAO_CATALOGOS')).not.toBeInTheDocument();

    const ws = { id: 'w1', name: 'Padaria', ownerId: 'u1', createdAtMs: 1, updatedAtMs: 1 } as Workspace;
    rerender(<SettingsPage {...baseProps} activeWorkspace={ws} />);
    expect(screen.getByText('SECAO_CATALOGOS')).toBeInTheDocument();
    expect(screen.getByText('SECAO_BACKUP_LOGS')).toBeInTheDocument();
  });
});
