import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import type { WorkspaceInvite } from '@/src/types/ledger';

const gmailMocks = vi.hoisted(() => {
  class MockGmailAuthRequiredError extends Error {}
  return {
    GmailAuthRequiredError: MockGmailAuthRequiredError,
    sendGmailInviteEmail: vi.fn(),
  };
});

vi.mock('@/src/services/gmailService', () => ({
  GmailAuthRequiredError: gmailMocks.GmailAuthRequiredError,
  sendGmailInviteEmail: gmailMocks.sendGmailInviteEmail,
}));

import { useTeamInvites } from './useTeamInvites';

const createdInvite: WorkspaceInvite = {
  id: 'inv-1',
  workspaceId: 'ws-1',
  workspaceName: 'Padaria',
  invitedEmail: 'novo@loja.com',
  role: 'operator',
  invitedByUid: 'u-1',
  invitedByEmail: 'admin@loja.com',
  status: 'pending',
  createdAtMs: 1000,
};

describe('useTeamInvites', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('registra convite, limpa formulário e reenvia Gmail após erro de token expirado', async () => {
    const onInviteMember = vi.fn().mockResolvedValue(createdInvite);
    const onAuthorizeGmailSend = vi
      .fn()
      .mockResolvedValueOnce('token-expirado')
      .mockResolvedValueOnce('token-novo');
    const onClearGmailAccess = vi.fn();
    const onClearPersisted = vi.fn();

    gmailMocks.sendGmailInviteEmail
      .mockRejectedValueOnce(new gmailMocks.GmailAuthRequiredError('expired'))
      .mockResolvedValueOnce(undefined);

    const { result } = renderHook(() =>
      useTeamInvites({
        onInviteMember,
        onAuthorizeGmailSend,
        onClearGmailAccess,
        onClearPersisted,
      })
    );

    act(() => {
      result.current.setInviteEmail('novo@loja.com');
    });

    await act(async () => {
      await result.current.handleInviteSubmit({ preventDefault: vi.fn() } as unknown as React.FormEvent);
    });

    expect(onInviteMember).toHaveBeenCalledWith('novo@loja.com', 'operator');
    expect(onClearPersisted).toHaveBeenCalledTimes(1);
    expect(result.current.emailModalInvite).toEqual(createdInvite);

    await act(async () => {
      await result.current.handleConfirmSendGmail();
    });

    expect(onClearGmailAccess).toHaveBeenCalledTimes(1);
    expect(onAuthorizeGmailSend).toHaveBeenCalledTimes(2);
    expect(gmailMocks.sendGmailInviteEmail).toHaveBeenCalledTimes(2);
    expect(result.current.emailModalInvite).toBeNull();
    expect(result.current.inviteSuccess).toContain('E-mail de convite enviado');
  });

  it('trata erros ao criar convite, copiar mensagem e enviar pelo Gmail', async () => {
    const onInviteMember = vi.fn().mockRejectedValueOnce(new Error('E-mail inválido'));
    const writeText = vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error('blocked'));
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });
    gmailMocks.sendGmailInviteEmail.mockRejectedValueOnce(new Error('Quota excedida'));

    const { result } = renderHook(() =>
      useTeamInvites({
        onInviteMember,
        onAuthorizeGmailSend: vi.fn().mockResolvedValue('tok'),
        onClearGmailAccess: vi.fn(),
        onClearPersisted: vi.fn(),
      })
    );

    await act(async () => {
      await result.current.handleInviteSubmit({ preventDefault: vi.fn() } as unknown as React.FormEvent);
    });
    expect(result.current.inviteError).toBe('E-mail inválido');
    expect(result.current.inviting).toBe(false);

    await act(async () => {
      await result.current.handleCopyInviteMessage(createdInvite);
    });
    expect(result.current.copiedInviteId).toBe('inv-1');

    act(() => {
      result.current.setEmailModalInvite(createdInvite);
    });
    await act(async () => {
      await result.current.handleCopyInviteMessage(createdInvite);
    });
    expect(result.current.emailSendError).toContain('bloqueou a cópia');

    await act(async () => {
      await result.current.handleConfirmSendGmail();
    });
    expect(result.current.emailSendError).toBe('Quota excedida');
    expect(result.current.sendingEmail).toBe(false);
  });
});
