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

  it('limpa dados quando deslogado, dispensa convites sem e-mail e encaminha erros ativos', () => {
    const onListenerError = vi.fn();
    let capturedMemError: ((err: Error) => void) | undefined;
    let capturedMemData: ((list: UserMembership[]) => void) | undefined;
    let capturedInvError: ((err: Error) => void) | undefined;
    const unsubMem = vi.fn();
    const unsubInv = vi.fn();

    const { result: loggedOut } = renderHook(() =>
      useWorkspaceDirectorySubscriptions({
        authReady: false,
        uid: null,
        hasUser: false,
        emailVerified: false,
        userEmail: null,
        userEmailLower: '',
        onListenerError,
      })
    );
    expect(loggedOut.current.ready).toBe(false);
    expect(subscribeUserMemberships).not.toHaveBeenCalled();

    subscribeUserMemberships.mockImplementation(
      (_uid: string, onData: (list: UserMembership[]) => void, onError: (err: Error) => void) => {
        capturedMemData = onData;
        capturedMemError = onError;
        onData([]);
        return unsubMem;
      }
    );
    subscribePendingInvites.mockImplementation(
      (_email: string, onData: (list: WorkspaceInvite[]) => void, onError: (err: Error) => void) => {
        capturedInvError = onError;
        onData([]);
        return unsubInv;
      }
    );

    const noEmailHook = renderHook(() =>
      useWorkspaceDirectorySubscriptions({
        authReady: true,
        uid: 'u_no_email',
        hasUser: true,
        emailVerified: true,
        userEmail: '',
        userEmailLower: '',
        onListenerError,
      })
    );
    expect(noEmailHook.result.current.ready).toBe(true);
    expect(subscribePendingInvites).not.toHaveBeenCalled();

    const activeHook = renderHook(() =>
      useWorkspaceDirectorySubscriptions({
        authReady: true,
        uid: 'u_2',
        hasUser: true,
        emailVerified: true,
        userEmail: 'a@b.com',
        userEmailLower: 'a@b.com',
        onListenerError,
      })
    );
    capturedMemError?.(new Error('mem-error'));
    capturedInvError?.(new Error('inv-error'));
    expect(onListenerError).toHaveBeenCalledTimes(2);

    activeHook.unmount();
    expect(unsubMem).toHaveBeenCalled();
    expect(unsubInv).toHaveBeenCalled();

    capturedMemData?.([{ workspaceId: 'ws_late', workspaceName: 'Late', role: 'viewer', joinedAtMs: 1 }]);
    capturedMemError?.(new Error('late-error'));
    expect(onListenerError).toHaveBeenCalledTimes(2);
  });
});
