import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = {
  clearCloudErrorLogsRecords: vi.fn(),
  clearSavedActiveWorkspaceId: vi.fn(),
  createWorkspaceRecord: vi.fn(),
  deleteWorkspaceCascadeRecord: vi.fn(),
  getSavedActiveWorkspaceId: vi.fn(),
  saveActiveWorkspaceId: vi.fn(),
  updateWorkspaceDetailsRecord: vi.fn(),
};

vi.mock('@/src/services/workspaceService', () => ({
  clearCloudErrorLogsRecords: (...args: unknown[]) => mocks.clearCloudErrorLogsRecords(...args),
  clearSavedActiveWorkspaceId: (...args: unknown[]) => mocks.clearSavedActiveWorkspaceId(...args),
  createWorkspaceRecord: (...args: unknown[]) => mocks.createWorkspaceRecord(...args),
  deleteWorkspaceCascadeRecord: (...args: unknown[]) => mocks.deleteWorkspaceCascadeRecord(...args),
  getSavedActiveWorkspaceId: (...args: unknown[]) => mocks.getSavedActiveWorkspaceId(...args),
  saveActiveWorkspaceId: (...args: unknown[]) => mocks.saveActiveWorkspaceId(...args),
  updateWorkspaceDetailsRecord: (...args: unknown[]) => mocks.updateWorkspaceDetailsRecord(...args),
}));

import { useWorkspaceLifecycleActions } from '@/src/hooks/workspace/useWorkspaceLifecycleActions';

describe('useWorkspaceLifecycleActions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('cria, alterna e exclui empresa atualizando seleção ativa e limpeza de logs', async () => {
    const setActiveWorkspaceIdState = vi.fn();
    const clearLocalCloudErrorLogs = vi.fn();
    const deletingRef = { current: new Set<string>() };
    mocks.createWorkspaceRecord.mockResolvedValueOnce('ws_new');
    mocks.getSavedActiveWorkspaceId.mockReturnValue('ws_1');
    mocks.deleteWorkspaceCascadeRecord.mockResolvedValueOnce(undefined);
    mocks.clearCloudErrorLogsRecords.mockResolvedValueOnce(undefined);

    const { result } = renderHook(() =>
      useWorkspaceLifecycleActions({
        uid: 'u_master',
        hasUser: true,
        displayName: 'Master',
        userEmailLower: 'master@empresa.com',
        isMaster: true,
        activeWorkspaceId: 'ws_1',
        activeWorkspace: { id: 'ws_1', name: 'Alpha', pixKey: 'pix', ownerId: 'u_master', createdAtMs: 1, updatedAtMs: 1 },
        activeRole: 'admin',
        memberships: [],
        availableWorkspaces: [
          { workspaceId: 'ws_1', workspaceName: 'Alpha', role: 'admin', joinedAtMs: 1 },
          { workspaceId: 'ws_2', workspaceName: 'Beta', role: 'admin', joinedAtMs: 2 },
        ],
        deletingWorkspaceIdsRef: deletingRef,
        setActiveWorkspaceIdState,
        clearLocalCloudErrorLogs,
      })
    );

    await act(async () => {
      const id = await result.current.createWorkspace('Nova Loja', 'pix@nova.com');
      expect(id).toBe('ws_new');
    });
    expect(mocks.saveActiveWorkspaceId).toHaveBeenCalledWith('u_master', 'ws_new');

    await act(async () => {
      await result.current.deleteWorkspace('ws_1');
      await result.current.clearCloudErrorLogs();
    });
    expect(mocks.clearSavedActiveWorkspaceId).toHaveBeenCalledWith('u_master');
    expect(setActiveWorkspaceIdState).toHaveBeenCalledWith('ws_2');
    expect(clearLocalCloudErrorLogs).toHaveBeenCalled();
  });
});
