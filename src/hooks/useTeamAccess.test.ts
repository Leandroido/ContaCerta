import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useTeamAccess } from '@/src/hooks/useTeamAccess';

describe('useTeamAccess', () => {
  it('integra convites, formulário de admin Master e restauração de rascunho', () => {
    window.sessionStorage.setItem(
      'contacerta:form:team_access',
      JSON.stringify({
        inviteEmail: 'convidado@empresa.com',
        inviteRole: 'viewer',
        newAdminEmail: 'admin@empresa.com',
        newAdminLabel: 'Admin',
        editingAdminId: null,
        editAdminEmail: '',
        editAdminLabel: '',
      })
    );

    const { result } = renderHook(() =>
      useTeamAccess({
        onInviteMember: vi.fn(),
        onAuthorizeGmailSend: vi.fn(async () => 'tok'),
        onClearGmailAccess: vi.fn(),
      })
    );

    expect(result.current.inviteEmail).toBe('convidado@empresa.com');
    expect(result.current.inviteRole).toBe('viewer');
    expect(result.current.newAdminEmail).toBe('admin@empresa.com');

    act(() => result.current.setInviteEmail('outro@empresa.com'));
    expect(result.current.inviteEmail).toBe('outro@empresa.com');
  });
});
