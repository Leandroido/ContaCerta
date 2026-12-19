import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { TeamAccessPage } from '@/src/pages/TeamAccessPage';
import type { TeamAccessPageProps } from '@/src/types/teamAccessPage';
import type { Workspace, WorkspaceInvite } from '@/src/types/ledger';

const workspace: Workspace = {
  id: 'ws-1',
  ownerId: 'u-admin',
  name: 'Padaria Central',
  createdAtMs: 1,
  updatedAtMs: 1,
};

const createdInvite: WorkspaceInvite = {
  id: 'inv-new',
  workspaceId: 'ws-1',
  workspaceName: 'Padaria Central',
  invitedEmail: 'maria@gmail.com',
  role: 'operator',
  invitedByUid: 'u-admin',
  invitedByEmail: 'dono@gmail.com',
  status: 'pending',
  createdAtMs: 10,
};

function renderPage(overrides: Partial<TeamAccessPageProps> = {}) {
  const props: TeamAccessPageProps = {
    currentUid: 'u-admin',
    currentUserEmail: 'dono@gmail.com',
    isMaster: false,
    hasGmailAccess: false,
    activeWorkspace: workspace,
    activeRole: 'admin',
    members: [
      {
        workspaceId: 'ws-1',
        uid: 'u-admin',
        email: 'dono@gmail.com',
        displayName: 'Dono',
        role: 'admin',
        inviteId: 'root',
        joinedAtMs: 1,
      },
    ],
    pendingInvites: [],
    sentInvites: [],
    onInviteMember: vi.fn().mockResolvedValue(createdInvite),
    onAcceptInvite: vi.fn().mockResolvedValue(undefined),
    onDeclineInvite: vi.fn().mockResolvedValue(undefined),
    onCancelInvite: vi.fn().mockResolvedValue(undefined),
    onUpdateMemberRole: vi.fn().mockResolvedValue(undefined),
    onRemoveMember: vi.fn().mockResolvedValue(undefined),
    onAuthorizeGmailSend: vi.fn().mockResolvedValue(undefined),
    onClearGmailAccess: vi.fn(),
    onNavigateToSettings: vi.fn(),
    ...overrides,
  };
  return { ...render(<TeamAccessPage {...props} />), props };
}

describe('TeamAccessPage', () => {
  it('exibe aviso quando não há empresa ativa', () => {
    renderPage({ activeWorkspace: null, activeRole: undefined });

    expect(screen.queryByRole('button', { name: /Convidar Usuário/i })).not.toBeInTheDocument();
  });

  it('envia convite com sucesso e abre modal de prévia de e-mail Gmail', async () => {
    const user = userEvent.setup();
    const { props } = renderPage();

    await user.type(screen.getByPlaceholderText('colaborador@gmail.com'), 'maria@gmail.com');
    await user.click(screen.getByRole('button', { name: /Convidar Usuário/i }));

    await waitFor(() => {
      expect(props.onInviteMember).toHaveBeenCalledWith('maria@gmail.com', 'operator');
    });
    expect(await screen.findByText('Confirmar envio de e-mail via Gmail')).toBeInTheDocument();
  });

  it('exibe erro quando o envio de convite falha', async () => {
    const user = userEvent.setup();
    renderPage({
      onInviteMember: vi.fn().mockRejectedValue(new Error('Usuário já possui convite pendente.')),
    });

    await user.type(screen.getByPlaceholderText('colaborador@gmail.com'), 'dup@gmail.com');
    await user.click(screen.getByRole('button', { name: /Convidar Usuário/i }));

    expect(await screen.findByText('Usuário já possui convite pendente.')).toBeInTheDocument();
  });

  it('oculta formulário de convite para papel não administrador', () => {
    renderPage({ activeRole: 'viewer' });

    expect(screen.queryByRole('button', { name: /Convidar Usuário/i })).not.toBeInTheDocument();
  });
});
