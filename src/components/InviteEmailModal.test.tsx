import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { InviteEmailModal } from '@/src/components/InviteEmailModal';
import type { WorkspaceInvite } from '@/src/types/ledger';
import type { InviteEmailDraft } from '@/src/utils/inviteEmail';

const invite: WorkspaceInvite = {
  id: 'inv-1',
  workspaceId: 'ws-1',
  workspaceName: 'Padaria Central',
  invitedEmail: 'novo@exemplo.com',
  role: 'operator',
  status: 'pending',
  invitedByUid: 'u-1',
  invitedByEmail: 'dono@exemplo.com',
  createdAtMs: 1,
};

const draft: InviteEmailDraft = {
  to: 'novo@exemplo.com',
  subject: 'Convite Padaria Central',
  body: 'Acesse o sistema pelo link enviado.',
};

describe('InviteEmailModal', () => {
  it('não renderiza quando invite ou draft está ausente', () => {
    const { container } = render(
      <InviteEmailModal
        invite={null}
        draft={null}
        emailSendError={null}
        sendingEmail={false}
        copiedInviteId={null}
        hasGmailAccess={false}
        onClose={vi.fn()}
        onCopy={vi.fn()}
        onConfirmSendGmail={vi.fn()}
      />
    );

    expect(container.firstChild).toBeNull();
  });

  it('exibe prévia, erro de envio e aciona copiar, confirmar e fechar (clique e Escape)', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const onCopy = vi.fn().mockResolvedValue(undefined);
    const onConfirmSendGmail = vi.fn().mockResolvedValue(undefined);

    render(
      <InviteEmailModal
        invite={invite}
        draft={draft}
        emailSendError="Falha ao autenticar Gmail"
        sendingEmail={false}
        copiedInviteId={null}
        hasGmailAccess={false}
        onClose={onClose}
        onCopy={onCopy}
        onConfirmSendGmail={onConfirmSendGmail}
      />
    );

    expect(screen.getByText('novo@exemplo.com')).toBeInTheDocument();
    expect(screen.getByText('Convite Padaria Central')).toBeInTheDocument();
    expect(screen.getByText('Falha ao autenticar Gmail')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Copiar link e texto/i }));
    expect(onCopy).toHaveBeenCalledWith(invite);

    await user.click(screen.getByRole('button', { name: /Conectar Gmail e Enviar/i }));
    expect(onConfirmSendGmail).toHaveBeenCalledTimes(1);

    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: /Agora não/i }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('bloqueia fechamento por Escape enquanto está enviando e mostra confirmação de copiado', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    render(
      <InviteEmailModal
        invite={invite}
        draft={draft}
        emailSendError={null}
        sendingEmail={true}
        copiedInviteId="inv-1"
        hasGmailAccess={true}
        onClose={onClose}
        onCopy={vi.fn()}
        onConfirmSendGmail={vi.fn()}
      />
    );

    expect(screen.getByText('Texto e link copiados')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Enviando/i })).toBeDisabled();

    await user.keyboard('{Escape}');
    expect(onClose).not.toHaveBeenCalled();
  });
});
