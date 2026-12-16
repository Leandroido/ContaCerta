import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { InviteGatePage } from '@/src/pages/InviteGatePage';
import { LoginPage } from '@/src/pages/LoginPage';
import type { WorkspaceInvite } from '@/src/types/ledger';

const mockUseAuth = vi.fn();

vi.mock('@/src/context/AuthContext', () => ({
  useAuth: () => mockUseAuth(),
}));

describe('Fluxo de autenticação e portão de convites', () => {
  beforeEach(() => {
    mockUseAuth.mockReset();
  });

  it('renderiza LoginPage, exibe erro de autenticação quando presente e aciona signInWithGoogle ao clicar', async () => {
    const user = userEvent.setup();
    const signInWithGoogle = vi.fn().mockResolvedValue(undefined);

    mockUseAuth.mockReturnValue({
      signInWithGoogle,
      signingIn: false,
      authError: 'Falha simulada ao conectar.',
    });

    render(<LoginPage />);

    expect(screen.getByText('ContaCerta')).toBeInTheDocument();
    expect(screen.getByText('Falha simulada ao conectar.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Entrar com Google/i }));
    expect(signInWithGoogle).toHaveBeenCalledTimes(1);
  });

  it('exibe tela restrita quando não há convites pendentes e permite sair da conta', async () => {
    const user = userEvent.setup();
    const onSignOut = vi.fn().mockResolvedValue(undefined);

    render(
      <InviteGatePage
        userEmail="visitante@gmail.com"
        pendingInvites={[]}
        onAcceptInvite={vi.fn()}
        onDeclineInvite={vi.fn()}
        onSignOut={onSignOut}
      />
    );

    expect(screen.getByText('Acesso restrito a usuários convidados')).toBeInTheDocument();
    expect(screen.getAllByText('visitante@gmail.com').length).toBeGreaterThanOrEqual(1);

    await user.click(screen.getByRole('button', { name: /Sair e trocar de conta/i }));
    expect(onSignOut).toHaveBeenCalledTimes(1);
  });

  it('permite aceitar ou recusar convite pendente na InviteGatePage e exibe erro em caso de falha', async () => {
    const user = userEvent.setup();
    const invite: WorkspaceInvite = {
      id: 'inv_1',
      workspaceId: 'ws_1',
      workspaceName: 'Empório Central',
      invitedEmail: 'operador@gmail.com',
      invitedByUid: 'admin_1',
      invitedByEmail: 'admin@gmail.com',
      role: 'operator',
      status: 'pending',
      createdAtMs: 1000,
    };

    const onAcceptInvite = vi.fn().mockRejectedValueOnce(new Error('Permissão negada no convite.')).mockResolvedValueOnce(undefined);
    const onDeclineInvite = vi.fn().mockResolvedValue(undefined);

    render(
      <InviteGatePage
        userEmail="operador@gmail.com"
        pendingInvites={[invite]}
        onAcceptInvite={onAcceptInvite}
        onDeclineInvite={onDeclineInvite}
        onSignOut={vi.fn()}
      />
    );

    expect(screen.getByText('Convite de acesso encontrado')).toBeInTheDocument();
    expect(screen.getByText('Empório Central')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Aceitar Acesso/i }));
    expect(onAcceptInvite).toHaveBeenCalledWith(invite);
    expect(await screen.findByText('Permissão negada no convite.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Recusar/i }));
    expect(onDeclineInvite).toHaveBeenCalledWith('inv_1');
  });
});
