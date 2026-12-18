import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AppErrorLogEntry, WorkspaceInvite } from '@/src/types/ledger';

const subscribeSentInvites = vi.fn();
const subscribeCloudErrorLogs = vi.fn();

vi.mock('@/src/services/workspaceService', () => ({
  subscribeSentInvites: (...args: unknown[]) => subscribeSentInvites(...args),
  subscribeCloudErrorLogs: (...args: unknown[]) => subscribeCloudErrorLogs(...args),
}));

import { useWorkspaceAdminFeeds } from '@/src/hooks/workspace/useWorkspaceAdminFeeds';

describe('useWorkspaceAdminFeeds', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('assina convites enviados e logs em nuvem somente para administradores ou Master', () => {
    const sentInvites: WorkspaceInvite[] = [
      {
        id: 'inv_1',
        workspaceId: 'ws_1',
        workspaceName: 'Doceria',
        invitedEmail: 'op@empresa.com',
        role: 'operator',
        invitedByUid: 'u_1',
        invitedByEmail: 'admin@empresa.com',
        status: 'pending',
        createdAtMs: 1,
      },
    ];
    const logs: AppErrorLogEntry[] = [];

    subscribeSentInvites.mockImplementation(
      (_wsId: string, _uid: string, _isMaster: boolean, onData: (list: WorkspaceInvite[]) => void) => {
        onData(sentInvites);
        return vi.fn();
      }
    );
    subscribeCloudErrorLogs.mockImplementation((_wsId: string, onData: (list: AppErrorLogEntry[]) => void) => {
      onData(logs);
      return vi.fn();
    });

    const deletingRef = { current: new Set<string>() };
    const onListenerError = vi.fn();
    const { result } = renderHook(() =>
      useWorkspaceAdminFeeds({
        ready: true,
        uid: 'u_1',
        workspaceId: 'ws_1',
        activeRole: 'admin',
        isMaster: false,
        deletingWorkspaceIdsRef: deletingRef,
        onListenerError,
      })
    );

    expect(result.current.sentInvites).toEqual(sentInvites);
    expect(result.current.cloudErrorLogs).toEqual(logs);
  });
});
