import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Workspace, WorkspaceMember } from '@/src/types/ledger';

const setErrorLogContext = vi.fn();
const getWorkspaceLogo = vi.fn();
const isValidLogoDataUrl = vi.fn();
const subscribeActiveWorkspaceBundle = vi.fn();
const saveCloudWorkspaceLogo = vi.fn();
const migrateLocalLogoToCloud = vi.fn();

vi.mock('@/src/services/errorLogService', () => ({
  setErrorLogContext: (...args: unknown[]) => setErrorLogContext(...args),
}));

vi.mock('@/src/services/logoService', () => ({
  getWorkspaceLogo: (...args: unknown[]) => getWorkspaceLogo(...args),
  isValidLogoDataUrl: (...args: unknown[]) => isValidLogoDataUrl(...args),
}));

vi.mock('@/src/services/workspaceService', () => ({
  subscribeActiveWorkspaceBundle: (...args: unknown[]) => subscribeActiveWorkspaceBundle(...args),
  saveCloudWorkspaceLogo: (...args: unknown[]) => saveCloudWorkspaceLogo(...args),
  migrateLocalLogoToCloud: (...args: unknown[]) => migrateLocalLogoToCloud(...args),
}));

import { useActiveWorkspaceBundle } from '@/src/hooks/workspace/useActiveWorkspaceBundle';

describe('useActiveWorkspaceBundle', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    migrateLocalLogoToCloud.mockResolvedValue(undefined);
    saveCloudWorkspaceLogo.mockResolvedValue(undefined);
  });

  it('assina bundle do workspace, migra logo local para nuvem e salva nova logo', async () => {
    const workspace: Workspace = {
      id: 'ws_1',
      name: 'Doceria',
      pixKey: 'pix@doceria.com',
      ownerId: 'u_1',
      createdAtMs: 1,
      updatedAtMs: 1,
    };
    const members: WorkspaceMember[] = [];

    subscribeActiveWorkspaceBundle.mockImplementation(
      (_wsId: string, cb: { onWorkspace: (w: Workspace) => void; onMembers: (m: WorkspaceMember[]) => void; onLogo: (u: string | null, m: boolean) => void }) => {
        cb.onWorkspace(workspace);
        cb.onMembers(members);
        cb.onLogo(null, true);
        return vi.fn();
      }
    );
    getWorkspaceLogo.mockReturnValue('data:image/png;base64,abc');
    isValidLogoDataUrl.mockReturnValue(true);

    const deletingRef = { current: new Set<string>() };
    const onListenerError = vi.fn();
    const { result } = renderHook(() =>
      useActiveWorkspaceBundle({
        ready: true,
        uid: 'u_1',
        userEmail: 'admin@doceria.com',
        workspaceId: 'ws_1',
        deletingWorkspaceIdsRef: deletingRef,
        onListenerError,
      })
    );

    expect(result.current.activeWorkspace).toEqual(workspace);
    expect(setErrorLogContext).toHaveBeenCalledWith({
      workspaceId: 'ws_1',
      uid: 'u_1',
      email: 'admin@doceria.com',
    });

    act(() => {
      result.current.migrateMissingLogoIfAdmin('admin');
    });
    expect(migrateLocalLogoToCloud).toHaveBeenCalledWith('u_1', 'ws_1', 'data:image/png;base64,abc');

    await act(async () => {
      await result.current.saveWorkspaceLogo('data:image/png;base64,xyz');
    });
    expect(saveCloudWorkspaceLogo).toHaveBeenCalledWith('u_1', 'ws_1', 'data:image/png;base64,xyz');
    expect(result.current.workspaceLogo).toBe('data:image/png;base64,xyz');
  });
});
