import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { UserMembership } from '@/src/types/ledger';

const getSavedActiveWorkspaceId = vi.fn();

vi.mock('@/src/services/workspaceService', () => ({
  getSavedActiveWorkspaceId: (...args: unknown[]) => getSavedActiveWorkspaceId(...args),
}));

import { useWorkspaceSelection } from '@/src/hooks/workspace/useWorkspaceSelection';

describe('useWorkspaceSelection', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('seleciona workspace salvo no localStorage e permite alternar em memória', () => {
    getSavedActiveWorkspaceId.mockReturnValue('ws_2');
    const memberships: UserMembership[] = [
      { workspaceId: 'ws_1', workspaceName: 'Alpha', role: 'admin', joinedAtMs: 1 },
      { workspaceId: 'ws_2', workspaceName: 'Beta', role: 'operator', joinedAtMs: 2 },
    ];

    const { result } = renderHook(() =>
      useWorkspaceSelection({
        authReady: true,
        ready: true,
        uid: 'u_1',
        isMaster: false,
        allWorkspaces: [],
        memberships,
      })
    );

    expect(result.current.resolvedActiveWorkspaceId).toBe('ws_2');

    act(() => {
      result.current.setActiveWorkspaceIdState('ws_1');
    });

    expect(result.current.resolvedActiveWorkspaceId).toBe('ws_1');
  });
});
