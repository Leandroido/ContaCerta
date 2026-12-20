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

  it('valida permissões, renomeia empresa e trata usuário sem autenticação ou perfil viewer', async () => {
    const setActiveWorkspaceIdState = vi.fn();
    const clearLocalCloudErrorLogs = vi.fn();
    mocks.updateWorkspaceDetailsRecord.mockResolvedValue(undefined);

    const { result: unauth } = renderHook(() =>
      useWorkspaceLifecycleActions({
        uid: null,
        hasUser: false,
        displayName: null,
        userEmailLower: '',
        isMaster: false,
        activeWorkspaceId: null,
        activeWorkspace: null,
        activeRole: 'viewer',
        memberships: [],
        availableWorkspaces: [],
        deletingWorkspaceIdsRef: { current: new Set() },
        setActiveWorkspaceIdState,
        clearLocalCloudErrorLogs,
      })
    );

    await expect(unauth.current.createWorkspace('X')).rejects.toThrow('não autenticado');
    await expect(unauth.current.updateWorkspaceDetails('X', '')).rejects.toThrow('não carregado');
    await expect(unauth.current.deleteWorkspace('ws_1')).rejects.toThrow('não autenticado');
    await expect(unauth.current.clearCloudErrorLogs()).resolves.toBeUndefined();

    const { result: viewer } = renderHook(() =>
      useWorkspaceLifecycleActions({
        uid: 'u_2',
        hasUser: true,
        displayName: 'Viewer',
        userEmailLower: 'v@a.com',
        isMaster: false,
        activeWorkspaceId: 'ws_only',
        activeWorkspace: null,
        activeRole: 'viewer',
        memberships: [{ workspaceId: 'ws_only', workspaceName: 'Única', role: 'viewer', joinedAtMs: 1 }],
        availableWorkspaces: [{ workspaceId: 'ws_only', workspaceName: 'Única', role: 'viewer', joinedAtMs: 1 }],
        deletingWorkspaceIdsRef: { current: new Set() },
        setActiveWorkspaceIdState,
        clearLocalCloudErrorLogs,
      })
    );

    await expect(viewer.current.createWorkspace('X')).rejects.toThrow('Master');
    await expect(viewer.current.deleteWorkspace('ws_only')).rejects.toThrow('Master');
    await expect(viewer.current.clearCloudErrorLogs()).rejects.toThrow('administradores');

    await act(async () => {
      await viewer.current.renameWorkspace('Renomeada');
    });
    expect(mocks.updateWorkspaceDetailsRecord).toHaveBeenCalledWith(
      expect.objectContaining({ workspaceId: 'ws_only', nextName: 'Renomeada', nextPixKey: '', hasOwnMembership: true })
    );

    const { result: masterOnly } = renderHook(() =>
      useWorkspaceLifecycleActions({
        uid: 'u_m',
        hasUser: true,
        displayName: 'Master',
        userEmailLower: 'm@a.com',
        isMaster: true,
        activeWorkspaceId: 'ws_only',
        activeWorkspace: null,
        activeRole: 'admin',
        memberships: [],
        availableWorkspaces: [{ workspaceId: 'ws_only', workspaceName: 'Única', role: 'admin', joinedAtMs: 1 }],
        deletingWorkspaceIdsRef: { current: new Set() },
        setActiveWorkspaceIdState,
        clearLocalCloudErrorLogs,
      })
    );
    await expect(masterOnly.current.deleteWorkspace('')).rejects.toThrow('Empresa inválida');
    mocks.getSavedActiveWorkspaceId.mockReturnValue(null);
    mocks.deleteWorkspaceCascadeRecord.mockResolvedValueOnce(undefined);
    await act(async () => {
      await masterOnly.current.deleteWorkspace('ws_only');
    });
    expect(setActiveWorkspaceIdState).toHaveBeenCalledWith(null);
  });
});
