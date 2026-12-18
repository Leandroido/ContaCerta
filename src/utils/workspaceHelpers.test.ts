import { describe, expect, it } from 'vitest';
import type { PlatformAdmin, UserMembership, Workspace, WorkspaceMember } from '@/src/types/ledger';
import { MASTER_USER_EMAIL } from '@/src/utils/ledger';
import {
  computeIsBaseMaster,
  computeIsMaster,
  resolveActiveRole,
  resolveActiveWorkspaceId,
  resolveAvailableWorkspaces,
} from '@/src/utils/workspaceHelpers';

const WORKSPACES: Workspace[] = [
  { id: 'ws_2', name: 'Padaria Beta', pixKey: '', ownerId: 'u2', createdAtMs: 200, updatedAtMs: 200 },
  { id: 'ws_1', name: 'Doceria Alpha', pixKey: '', ownerId: 'u1', createdAtMs: 100, updatedAtMs: 100 },
];

const MEMBERSHIPS: UserMembership[] = [
  { workspaceId: 'ws_1', workspaceName: 'Doceria Alpha', role: 'operator', joinedAtMs: 100 },
];

describe('workspaceHelpers', () => {
  it('identifica Master principal e Masters delegados quando e-mail está verificado', () => {
    const admins: PlatformAdmin[] = [
      { id: 'a1', ownerId: 'm1', email: 'socio@empresa.com', label: 'Sócio', createdAtMs: 1, updatedAtMs: 1 },
    ];

    expect(computeIsBaseMaster(true, MASTER_USER_EMAIL)).toBe(true);
    expect(computeIsBaseMaster(false, MASTER_USER_EMAIL)).toBe(false);
    expect(computeIsMaster(true, 'socio@empresa.com', admins)).toBe(true);
    expect(computeIsMaster(true, 'outro@empresa.com', admins)).toBe(false);
  });

  it('consolida workspaces disponíveis ordenados para Master sem sobrescrever vínculos existentes', () => {
    expect(resolveAvailableWorkspaces(false, WORKSPACES, MEMBERSHIPS)).toEqual(MEMBERSHIPS);

    const merged = resolveAvailableWorkspaces(true, WORKSPACES, MEMBERSHIPS);
    expect(merged.map((item) => item.workspaceId)).toEqual(['ws_1', 'ws_2']);
    expect(merged[0].role).toBe('operator');
    expect(merged[1].role).toBe('admin');
  });

  it('resolve workspace ativo priorizando seleção atual, valor salvo e fallback inicial', () => {
    const available: UserMembership[] = [
      { workspaceId: 'ws_1', workspaceName: 'Alpha', role: 'admin', joinedAtMs: 1 },
      { workspaceId: 'ws_2', workspaceName: 'Beta', role: 'viewer', joinedAtMs: 2 },
    ];

    expect(resolveActiveWorkspaceId(false, 'u1', available, 'ws_2', 'ws_1')).toBeNull();
    expect(resolveActiveWorkspaceId(true, 'u1', available, 'ws_2', 'ws_1')).toBe('ws_2');
    expect(resolveActiveWorkspaceId(true, 'u1', available, 'missing', 'ws_2')).toBe('ws_2');
    expect(resolveActiveWorkspaceId(true, 'u1', available, null, 'missing')).toBe('ws_1');
  });

  it('determina o papel efetivo considerando Master, dono, lista de membros e vínculo', () => {
    const members: WorkspaceMember[] = [
      {
        workspaceId: 'ws_1',
        uid: 'u_op',
        email: 'op@empresa.com',
        displayName: 'Op',
        role: 'operator',
        inviteId: 'i1',
        joinedAtMs: 1,
      },
    ];

    expect(
      resolveActiveRole({
        uid: 'u_op',
        workspaceId: 'ws_1',
        activeWorkspaceOwnerId: 'owner_1',
        isMaster: false,
        members,
        availableWorkspaces: MEMBERSHIPS,
      })
    ).toBe('operator');

    expect(
      resolveActiveRole({
        uid: 'owner_1',
        workspaceId: 'ws_1',
        activeWorkspaceOwnerId: 'owner_1',
        isMaster: false,
        members,
        availableWorkspaces: [],
      })
    ).toBe('admin');

    expect(
      resolveActiveRole({
        uid: 'any_user',
        workspaceId: 'ws_1',
        isMaster: true,
        members: [],
        availableWorkspaces: [],
      })
    ).toBe('admin');
  });
});
