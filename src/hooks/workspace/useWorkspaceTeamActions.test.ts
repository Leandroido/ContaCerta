import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { WorkspaceInvite } from '@/src/types/ledger';

const mocks = {
  acceptWorkspaceInviteRecord: vi.fn(),
  clearSavedActiveWorkspaceId: vi.fn(),
  createWorkspaceInviteRecord: vi.fn(),
  deleteWorkspaceInviteRecord: vi.fn(),
  removeWorkspaceMemberRecord: vi.fn(),
  updateWorkspaceMemberRoleRecord: vi.fn(),
};

vi.mock('@/src/services/workspaceService', () => ({
  acceptWorkspaceInviteRecord: (...args: unknown[]) => mocks.acceptWorkspaceInviteRecord(...args),
  clearSavedActiveWorkspaceId: (...args: unknown[]) => mocks.clearSavedActiveWorkspaceId(...args),
  createWorkspaceInviteRecord: (...args: unknown[]) => mocks.createWorkspaceInviteRecord(...args),
  deleteWorkspaceInviteRecord: (...args: unknown[]) => mocks.deleteWorkspaceInviteRecord(...args),
  removeWorkspaceMemberRecord: (...args: unknown[]) => mocks.removeWorkspaceMemberRecord(...args),
  updateWorkspaceMemberRoleRecord: (...args: unknown[]) => mocks.updateWorkspaceMemberRoleRecord(...args),
}));

import { useWorkspaceTeamActions } from '@/src/hooks/workspace/useWorkspaceTeamActions';

describe('useWorkspaceTeamActions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('envia convites, aceita convite e atualiza papel de membro', async () => {
    const selectWorkspace = vi.fn();
    const clearActiveWorkspaceSelection = vi.fn();
    const invite: WorkspaceInvite = {
      id: 'inv_1',
      workspaceId: 'ws_2',
      workspaceName: 'Beta',
      invitedEmail: 'u@empresa.com',
      role: 'operator',
      invitedByUid: 'owner_2',
      invitedByEmail: 'dono@empresa.com',
      status: 'pending',
      createdAtMs: 1,
    };

    mocks.createWorkspaceInviteRecord.mockResolvedValueOnce(invite);
    mocks.acceptWorkspaceInviteRecord.mockResolvedValueOnce(undefined);
    mocks.updateWorkspaceMemberRoleRecord.mockResolvedValueOnce(undefined);

    const { result } = renderHook(() =>
      useWorkspaceTeamActions({
        uid: 'u_1',
        hasUser: true,
        displayName: 'Admin',
        userEmailLower: 'admin@empresa.com',
        activeWorkspaceId: 'ws_1',
        activeWorkspace: { id: 'ws_1', name: 'Alpha', pixKey: '', ownerId: 'u_1', createdAtMs: 1, updatedAtMs: 1 },
        members: [
          {
            workspaceId: 'ws_1',
            uid: 'u_op',
            email: 'op@empresa.com',
            displayName: 'Operador',
            role: 'operator',
            inviteId: 'i1',
            joinedAtMs: 1,
          },
        ],
        sentInvites: [],
        selectWorkspace,
        clearActiveWorkspaceSelection,
      })
    );

    await act(async () => {
      await result.current.inviteMember('novo@empresa.com', 'viewer');
      await result.current.acceptInvite(invite);
      await result.current.updateMemberRole('u_op', 'admin');
    });

    expect(mocks.createWorkspaceInviteRecord).toHaveBeenCalled();
    expect(selectWorkspace).toHaveBeenCalledWith('ws_2');
    expect(mocks.updateWorkspaceMemberRoleRecord).toHaveBeenCalledWith('ws_1', 'u_op', 'admin', 'Operador');
  });
});
