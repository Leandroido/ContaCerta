import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { UserMembership, WorkspaceInvite } from '@/src/types/ledger';

const subscribePlatformAdmins = vi.fn();
const subscribeAllWorkspaces = vi.fn();
const subscribeUserMemberships = vi.fn();
const subscribePendingInvites = vi.fn();

vi.mock('@/src/services/workspaceService', () => ({
  subscribePlatformAdmins: (...args: unknown[]) => subscribePlatformAdmins(...args),
  subscribeAllWorkspaces: (...args: unknown[]) => subscribeAllWorkspaces(...args),
  subscribeUserMemberships: (...args: unknown[]) => subscribeUserMemberships(...args),
  subscribePendingInvites: (...args: unknown[]) => subscribePendingInvites(...args),
}));

import { useWorkspaceDirectorySubscriptions } from '@/src/hooks/workspace/useWorkspaceDirectorySubscriptions';

describe('useWorkspaceDirectorySubscriptions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    subscribePlatformAdmins.mockImplementation((_e: string, _b: boolean, onData: (list: unknown[]) => void) => {
      onData([]);
      return vi.fn();
    });
    subscribeAllWorkspaces.mockImplementation((onData: (list: unknown[]) => void) => {
      onData([]);
      return vi.fn();
    });
  });

  it('marca ready como true quando vínculos e convites pendentes concluem o carregamento', () => {
    const memberships: UserMembership[] = [
      { workspaceId: 'ws_1', workspaceName: 'Doceria', role: 'admin', joinedAtMs: 1 },
    ];
    const invites: WorkspaceInvite[] = [];

    subscribeUserMemberships.mockImplementation((_uid: string, onData: (list: UserMembership[]) => void) => {
      onData(memberships);
      return vi.fn();
    });
    subscribePendingInvites.mockImplementation((_email: string, onData: (list: WorkspaceInvite[]) => void) => {
      onData(invites);
      return vi.fn();
    });

    const onListenerError = vi.fn();
    const { result } = renderHook(() =>
      useWorkspaceDirectorySubscriptions({
        authReady: true,
        uid: 'u_1',
        hasUser: true,
        emailVerified: true,
        userEmail: 'user@empresa.com',
        userEmailLower: 'user@empresa.com',
        onListenerError,
      })
    );

    expect(result.current.ready).toBe(true);
    expect(result.current.memberships).toEqual(memberships);
  });
});
