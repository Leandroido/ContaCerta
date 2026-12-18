import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MasterWorkspacesPanel } from '@/src/components/settings/workspaces/MasterWorkspacesPanel';
import type { UserMembership } from '@/src/types/ledger';

describe('MasterWorkspacesPanel', () => {
  it('aciona abertura de empresa e confirmação de exclusão', async () => {
    const user = userEvent.setup();
    const onSelectWorkspace = vi.fn();
    const setConfirmDeleteWorkspaceId = vi.fn();
    const memberships: UserMembership[] = [
      { workspaceId: 'w1', workspaceName: 'Loja A', role: 'admin', joinedAtMs: 1 },
    ];

    render(
      <MasterWorkspacesPanel
        currentUserEmail="master@app.com" activeWorkspace={null} memberships={memberships}
        newCompanyName="" setNewCompanyName={vi.fn()} newCompanyPixKey="" setNewCompanyPixKey={vi.fn()}
        creatingCompany={false} createCompanyError={null} createCompanySuccess={null}
        confirmDeleteWorkspaceId={null} setConfirmDeleteWorkspaceId={setConfirmDeleteWorkspaceId}
        deletingWorkspaceId={null} deleteCompanyError={null} setDeleteCompanyError={vi.fn()}
        deleteCompanySuccess={null} onSelectWorkspace={onSelectWorkspace}
        onCreateCompany={vi.fn(async () => undefined)} onDeleteCompany={vi.fn(async () => undefined)}
      />
    );

    await user.click(screen.getByRole('button', { name: 'Abrir' }));
    await user.click(screen.getByRole('button', { name: 'Excluir empresa Loja A' }));

    expect(onSelectWorkspace).toHaveBeenCalledWith('w1');
    expect(setConfirmDeleteWorkspaceId).toHaveBeenCalledWith('w1');
  });
});
