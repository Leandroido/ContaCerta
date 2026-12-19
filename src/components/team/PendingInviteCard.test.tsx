import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { WorkspaceInvite } from '@/src/types/ledger';
import { PendingInviteCard } from './PendingInviteCard';

const invite: WorkspaceInvite = {
  id: 'inv-1',
  workspaceId: 'ws-1',
  workspaceName: 'Padaria Central',
  invitedEmail: 'novo@loja.com',
  role: 'operator',
  invitedByUid: 'u-1',
  invitedByEmail: 'admin@loja.com',
  status: 'pending',
  createdAtMs: 1,
};

describe('PendingInviteCard', () => {
  it('exibe dados do convite e aciona aceitar/recusar', async () => {
    const user = userEvent.setup();
    const onAccept = vi.fn();
    const onDecline = vi.fn();

    render(
      <PendingInviteCard invite={invite} isBusy={false} onDecline={onDecline} onAccept={onAccept} />
    );

    expect(screen.getByText('Padaria Central')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Aceitar Acesso' }));
    expect(onAccept).toHaveBeenCalledWith(invite);

    await user.click(screen.getByRole('button', { name: 'Recusar' }));
    expect(onDecline).toHaveBeenCalledWith(invite);
  });
});
