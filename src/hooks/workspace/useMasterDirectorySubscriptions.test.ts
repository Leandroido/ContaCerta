import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PlatformAdmin, Workspace } from '@/src/types/ledger';
import { MASTER_USER_EMAIL } from '@/src/utils/ledger';

const subscribePlatformAdmins = vi.fn();
const subscribeAllWorkspaces = vi.fn();

vi.mock('@/src/services/workspaceService', () => ({
  subscribePlatformAdmins: (...args: unknown[]) => subscribePlatformAdmins(...args),
  subscribeAllWorkspaces: (...args: unknown[]) => subscribeAllWorkspaces(...args),
}));

import { useMasterDirectorySubscriptions } from '@/src/hooks/workspace/useMasterDirectorySubscriptions';

describe('useMasterDirectorySubscriptions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('assina admins Master e todas as empresas para usuário com permissão Master', () => {
    const admins: PlatformAdmin[] = [
      { id: 'pa_1', ownerId: 'm1', email: 'socio@empresa.com', label: 'Sócio', createdAtMs: 1, updatedAtMs: 1 },
    ];
    const workspaces: Workspace[] = [
      { id: 'ws_1', name: 'Empresa 1', pixKey: '', ownerId: 'u1', createdAtMs: 1, updatedAtMs: 1 },
    ];

    subscribePlatformAdmins.mockImplementation(
      (_email: string, _isBase: boolean, onData: (list: PlatformAdmin[]) => void) => {
        onData(admins);
        return vi.fn();
      }
    );
    subscribeAllWorkspaces.mockImplementation((onData: (list: Workspace[]) => void) => {
      onData(workspaces);
      return vi.fn();
    });

    const onListenerError = vi.fn();
    const { result } = renderHook(() =>
      useMasterDirectorySubscriptions({
        authReady: true,
        uid: 'u_master',
        emailVerified: true,
        userEmail: MASTER_USER_EMAIL,
        userEmailLower: MASTER_USER_EMAIL,
        onListenerError,
      })
    );

    expect(result.current.isBaseMaster).toBe(true);
    expect(result.current.isMaster).toBe(true);
    expect(result.current.allWorkspacesLoaded).toBe(true);
    expect(result.current.allWorkspaces).toEqual(workspaces);
  });
});
