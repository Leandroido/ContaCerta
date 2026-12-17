import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  AppErrorLogEntry,
  PlatformAdmin,
  UserMembership,
  Workspace,
  WorkspaceInvite,
  WorkspaceMember,
} from '@/src/types/ledger';
import { MASTER_USER_EMAIL } from '@/src/utils/ledger';

const mockUseAuth = vi.fn();

vi.mock('@/src/context/AuthContext', () => ({
  useAuth: () => mockUseAuth(),
}));

const mockSetErrorLogContext = vi.fn();
vi.mock('@/src/services/errorLogService', () => ({
  setErrorLogContext: (...args: unknown[]) => mockSetErrorLogContext(...args),
}));

const mockGetWorkspaceLogo = vi.fn().mockReturnValue(null);
const mockIsValidLogoDataUrl = vi.fn().mockReturnValue(false);
vi.mock('@/src/services/logoService', () => ({
  getWorkspaceLogo: (...args: unknown[]) => mockGetWorkspaceLogo(...args),
  isValidLogoDataUrl: (...args: unknown[]) => mockIsValidLogoDataUrl(...args),
}));

const workspaceMocks = {
  getSavedActiveWorkspaceId: vi.fn<(uid: string) => string | null>().mockReturnValue(null),
  saveActiveWorkspaceId: vi.fn(),
  clearSavedActiveWorkspaceId: vi.fn(),
  subscribePlatformAdmins: vi.fn(),
  subscribeUserMemberships: vi.fn(),
  subscribeAllWorkspaces: vi.fn(),
  subscribePendingInvites: vi.fn(),
  subscribeActiveWorkspaceBundle: vi.fn(),
  subscribeSentInvites: vi.fn(),
  subscribeCloudErrorLogs: vi.fn(),
  createWorkspaceRecord: vi.fn(),
  updateWorkspaceDetailsRecord: vi.fn(),
  saveCloudWorkspaceLogo: vi.fn(),
  migrateLocalLogoToCloud: vi.fn(),
  createWorkspaceInviteRecord: vi.fn(),
  acceptWorkspaceInviteRecord: vi.fn(),
  deleteWorkspaceInviteRecord: vi.fn(),
  updateWorkspaceMemberRoleRecord: vi.fn(),
  removeWorkspaceMemberRecord: vi.fn(),
  deleteWorkspaceCascadeRecord: vi.fn(),
  clearCloudErrorLogsRecords: vi.fn(),
  createPlatformAdminRecord: vi.fn(),
  updatePlatformAdminRecord: vi.fn(),
  deletePlatformAdminRecord: vi.fn(),
};

vi.mock('@/src/services/workspaceService', () => ({
  getSavedActiveWorkspaceId: (uid: string) => workspaceMocks.getSavedActiveWorkspaceId(uid),
  saveActiveWorkspaceId: (...args: unknown[]) => workspaceMocks.saveActiveWorkspaceId(...args),
  clearSavedActiveWorkspaceId: (...args: unknown[]) => workspaceMocks.clearSavedActiveWorkspaceId(...args),
  subscribePlatformAdmins: (...args: unknown[]) => workspaceMocks.subscribePlatformAdmins(...args),
  subscribeUserMemberships: (...args: unknown[]) => workspaceMocks.subscribeUserMemberships(...args),
  subscribeAllWorkspaces: (...args: unknown[]) => workspaceMocks.subscribeAllWorkspaces(...args),
  subscribePendingInvites: (...args: unknown[]) => workspaceMocks.subscribePendingInvites(...args),
  subscribeActiveWorkspaceBundle: (...args: unknown[]) => workspaceMocks.subscribeActiveWorkspaceBundle(...args),
  subscribeSentInvites: (...args: unknown[]) => workspaceMocks.subscribeSentInvites(...args),
  subscribeCloudErrorLogs: (...args: unknown[]) => workspaceMocks.subscribeCloudErrorLogs(...args),
  createWorkspaceRecord: (...args: unknown[]) => workspaceMocks.createWorkspaceRecord(...args),
  updateWorkspaceDetailsRecord: (...args: unknown[]) => workspaceMocks.updateWorkspaceDetailsRecord(...args),
  saveCloudWorkspaceLogo: (...args: unknown[]) => workspaceMocks.saveCloudWorkspaceLogo(...args),
  migrateLocalLogoToCloud: (...args: unknown[]) => workspaceMocks.migrateLocalLogoToCloud(...args),
  createWorkspaceInviteRecord: (...args: unknown[]) => workspaceMocks.createWorkspaceInviteRecord(...args),
  acceptWorkspaceInviteRecord: (...args: unknown[]) => workspaceMocks.acceptWorkspaceInviteRecord(...args),
  deleteWorkspaceInviteRecord: (...args: unknown[]) => workspaceMocks.deleteWorkspaceInviteRecord(...args),
  updateWorkspaceMemberRoleRecord: (...args: unknown[]) => workspaceMocks.updateWorkspaceMemberRoleRecord(...args),
  removeWorkspaceMemberRecord: (...args: unknown[]) => workspaceMocks.removeWorkspaceMemberRecord(...args),
  deleteWorkspaceCascadeRecord: (...args: unknown[]) => workspaceMocks.deleteWorkspaceCascadeRecord(...args),
  clearCloudErrorLogsRecords: (...args: unknown[]) => workspaceMocks.clearCloudErrorLogsRecords(...args),
  createPlatformAdminRecord: (...args: unknown[]) => workspaceMocks.createPlatformAdminRecord(...args),
  updatePlatformAdminRecord: (...args: unknown[]) => workspaceMocks.updatePlatformAdminRecord(...args),
  deletePlatformAdminRecord: (...args: unknown[]) => workspaceMocks.deletePlatformAdminRecord(...args),
}));

import { useWorkspace } from '@/src/hooks/useWorkspace';

const SAMPLE_WORKSPACES: Workspace[] = [
  {
    id: 'ws_1',
    name: 'Doceria Alpha',
    pixKey: 'alpha@pix.com',
    ownerId: 'owner_1',
    createdAtMs: 1000,
    updatedAtMs: 1000,
  },
  {
    id: 'ws_2',
    name: 'Padaria Beta',
    pixKey: '',
    ownerId: 'owner_2',
    createdAtMs: 2000,
    updatedAtMs: 2000,
  },
];

const SAMPLE_MEMBERSHIPS: UserMembership[] = [
  { workspaceId: 'ws_1', workspaceName: 'Doceria Alpha', role: 'operator', joinedAtMs: 1000 },
  { workspaceId: 'ws_2', workspaceName: 'Padaria Beta', role: 'viewer', joinedAtMs: 2000 },
];

const SAMPLE_MEMBERS_WS1: WorkspaceMember[] = [
  {
    workspaceId: 'ws_1',
    uid: 'owner_1',
    email: 'owner@empresa.com',
    displayName: 'Dono',
    role: 'admin',
    inviteId: 'inv_owner',
    joinedAtMs: 1000,
  },
  {
    workspaceId: 'ws_1',
    uid: 'user_op',
    email: 'operador@empresa.com',
    displayName: 'Operador',
    role: 'operator',
    inviteId: 'inv_op',
    joinedAtMs: 1100,
  },
];

function setupDefaultSubscriptions(options?: {
  memberships?: UserMembership[];
  allWorkspaces?: Workspace[];
  platformAdmins?: PlatformAdmin[];
  pendingInvites?: WorkspaceInvite[];
  bundleMembers?: WorkspaceMember[];
  cloudErrorLogs?: AppErrorLogEntry[];
}) {
  const memberships = options?.memberships ?? SAMPLE_MEMBERSHIPS;
  const allWorkspaces = options?.allWorkspaces ?? SAMPLE_WORKSPACES;
  const platformAdmins = options?.platformAdmins ?? [];
  const pendingInvites = options?.pendingInvites ?? [];
  const bundleMembers = options?.bundleMembers ?? SAMPLE_MEMBERS_WS1;
  const cloudErrorLogs = options?.cloudErrorLogs ?? [];

  workspaceMocks.subscribePlatformAdmins.mockImplementation(
    (_email: string, _isBaseMaster: boolean, onData: (list: PlatformAdmin[]) => void) => {
      onData(platformAdmins);
      return vi.fn();
    }
  );
  workspaceMocks.subscribeUserMemberships.mockImplementation(
    (_uid: string, onData: (list: UserMembership[]) => void) => {
      onData(memberships);
      return vi.fn();
    }
  );
  workspaceMocks.subscribeAllWorkspaces.mockImplementation((onData: (list: Workspace[]) => void) => {
    onData(allWorkspaces);
    return vi.fn();
  });
  workspaceMocks.subscribePendingInvites.mockImplementation(
    (_email: string, onData: (list: WorkspaceInvite[]) => void) => {
      onData(pendingInvites);
      return vi.fn();
    }
  );
  workspaceMocks.subscribeActiveWorkspaceBundle.mockImplementation(
    (
      wsId: string,
      callbacks: {
        onWorkspace: (ws: Workspace | null) => void;
        onMembers: (list: WorkspaceMember[]) => void;
        onLogo: (url: string | null, missing: boolean) => void;
      }
    ) => {
      const ws = allWorkspaces.find((item) => item.id === wsId) ?? null;
      callbacks.onWorkspace(ws);
      callbacks.onMembers(wsId === 'ws_1' ? bundleMembers : []);
      callbacks.onLogo(null, false);
      return vi.fn();
    }
  );
  workspaceMocks.subscribeSentInvites.mockImplementation(
    (_wsId: string, _uid: string, _isMaster: boolean, onData: (list: WorkspaceInvite[]) => void) => {
      onData([]);
      return vi.fn();
    }
  );
  workspaceMocks.subscribeCloudErrorLogs.mockImplementation(
    (_wsId: string, onData: (list: AppErrorLogEntry[]) => void) => {
      onData(cloudErrorLogs);
      return vi.fn();
    }
  );
}

describe('useWorkspace', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    workspaceMocks.getSavedActiveWorkspaceId.mockReturnValue(null);
    setupDefaultSubscriptions();
  });

  it('resolve empresa salva em localStorage e papel de operador/visualizador por membro', async () => {
    mockUseAuth.mockReturnValue({
      authReady: true,
      user: { uid: 'user_op', email: 'operador@empresa.com', emailVerified: true, displayName: 'Operador' },
    });
    workspaceMocks.getSavedActiveWorkspaceId.mockReturnValue('ws_2');

    const { result } = renderHook(() => useWorkspace());

    await waitFor(() => {
      expect(result.current.ready).toBe(true);
    });

    expect(result.current.isMaster).toBe(false);
    expect(result.current.activeWorkspaceId).toBe('ws_2');
    expect(result.current.activeWorkspace?.name).toBe('Padaria Beta');
    expect(result.current.activeRole).toBe('viewer');
    expect(mockSetErrorLogContext).toHaveBeenCalledWith({
      workspaceId: 'ws_2',
      uid: 'user_op',
      email: 'operador@empresa.com',
    });

    act(() => {
      result.current.selectWorkspace('ws_1');
    });

    await waitFor(() => {
      expect(result.current.activeWorkspaceId).toBe('ws_1');
    });
    expect(workspaceMocks.saveActiveWorkspaceId).toHaveBeenCalledWith('user_op', 'ws_1');
    expect(result.current.activeRole).toBe('operator');
  });

  it('concede acesso Master global e bloqueia criação/exclusão de empresa para não-Master', async () => {
    mockUseAuth.mockReturnValue({
      authReady: true,
      user: { uid: 'user_op', email: 'operador@empresa.com', emailVerified: true, displayName: 'Operador' },
    });

    const { result: nonMasterHook } = renderHook(() => useWorkspace());
    await waitFor(() => expect(nonMasterHook.current.ready).toBe(true));

    await expect(nonMasterHook.current.createWorkspace('Nova Empresa')).rejects.toThrow(
      'Apenas o usuário Master pode criar novas empresas.'
    );
    await expect(nonMasterHook.current.deleteWorkspace('ws_1')).rejects.toThrow(
      'Apenas o usuário Master pode excluir empresas.'
    );

    mockUseAuth.mockReturnValue({
      authReady: true,
      user: { uid: 'master_uid', email: MASTER_USER_EMAIL, emailVerified: true, displayName: 'Master' },
    });
    workspaceMocks.createWorkspaceRecord.mockResolvedValueOnce('ws_3');

    const { result: masterHook } = renderHook(() => useWorkspace());
    await waitFor(() => expect(masterHook.current.ready).toBe(true));

    expect(masterHook.current.isBaseMaster).toBe(true);
    expect(masterHook.current.isMaster).toBe(true);
    expect(masterHook.current.activeRole).toBe('admin');
    expect(masterHook.current.memberships).toHaveLength(2);

    let createdId = '';
    await act(async () => {
      createdId = await masterHook.current.createWorkspace('Nova Empresa', 'pix@nova.com');
    });

    expect(createdId).toBe('ws_3');
    expect(workspaceMocks.createWorkspaceRecord).toHaveBeenCalledWith({
      uid: 'master_uid',
      userEmailLower: MASTER_USER_EMAIL,
      displayName: 'Master',
      rawName: 'Nova Empresa',
      rawPixKey: 'pix@nova.com',
    });
    expect(workspaceMocks.saveActiveWorkspaceId).toHaveBeenCalledWith('master_uid', 'ws_3');
  });

  it('reconhece administrador Master secundário via platformAdmins e bloqueia edição da lista global', async () => {
    const admins: PlatformAdmin[] = [
      {
        id: 'pa_1',
        ownerId: 'master_uid',
        email: 'socio@empresa.com',
        label: 'Sócio Master',
        createdAtMs: 1000,
        updatedAtMs: 1000,
      },
    ];
    setupDefaultSubscriptions({ platformAdmins: admins });
    mockUseAuth.mockReturnValue({
      authReady: true,
      user: { uid: 'socio_uid', email: 'socio@empresa.com', emailVerified: true, displayName: 'Sócio' },
    });

    const { result } = renderHook(() => useWorkspace());
    await waitFor(() => expect(result.current.ready).toBe(true));

    expect(result.current.isMaster).toBe(true);
    expect(result.current.isBaseMaster).toBe(false);
    await expect(
      result.current.createPlatformAdmin({ email: 'outro@empresa.com', label: 'Outro' })
    ).rejects.toThrow('Apenas o usuário Master principal pode cadastrar administradores Master no banco.');
  });

  it('aceita e recusa convites pendentes atualizando a empresa ativa', async () => {
    const pendingInvite: WorkspaceInvite = {
      id: 'inv_1',
      workspaceId: 'ws_2',
      workspaceName: 'Padaria Beta',
      invitedEmail: 'operador@empresa.com',
      role: 'operator',
      invitedByUid: 'owner_2',
      invitedByEmail: 'dono2@empresa.com',
      status: 'pending',
      createdAtMs: 3000,
    };
    setupDefaultSubscriptions({
      memberships: [SAMPLE_MEMBERSHIPS[0]],
      pendingInvites: [pendingInvite],
    });
    mockUseAuth.mockReturnValue({
      authReady: true,
      user: { uid: 'user_op', email: 'operador@empresa.com', emailVerified: true, displayName: 'Operador' },
    });
    workspaceMocks.acceptWorkspaceInviteRecord.mockResolvedValueOnce(undefined);
    workspaceMocks.deleteWorkspaceInviteRecord.mockResolvedValueOnce(undefined);

    const { result } = renderHook(() => useWorkspace());
    await waitFor(() => expect(result.current.ready).toBe(true));

    expect(result.current.pendingInvites).toHaveLength(1);

    await act(async () => {
      await result.current.acceptInvite(pendingInvite);
    });

    expect(workspaceMocks.acceptWorkspaceInviteRecord).toHaveBeenCalledWith({
      uid: 'user_op',
      userEmailLower: 'operador@empresa.com',
      displayName: 'Operador',
      invite: pendingInvite,
    });
    expect(workspaceMocks.saveActiveWorkspaceId).toHaveBeenCalledWith('user_op', 'ws_2');

    await act(async () => {
      await result.current.declineInvite('inv_1');
    });
    expect(workspaceMocks.deleteWorkspaceInviteRecord).toHaveBeenCalledWith('inv_1');
  });

  it('remove referência local da empresa se o usuário remover a si mesmo e limpa logs apenas para admin/Master', async () => {
    mockUseAuth.mockReturnValue({
      authReady: true,
      user: { uid: 'user_op', email: 'operador@empresa.com', emailVerified: true, displayName: 'Operador' },
    });
    workspaceMocks.removeWorkspaceMemberRecord.mockResolvedValueOnce(undefined);

    const { result } = renderHook(() => useWorkspace());
    await waitFor(() => expect(result.current.ready).toBe(true));

    await expect(result.current.clearCloudErrorLogs()).rejects.toThrow(
      'Apenas administradores ou Master podem limpar o histórico de erros na nuvem.'
    );

    await act(async () => {
      await result.current.removeMember('user_op');
    });
    expect(workspaceMocks.removeWorkspaceMemberRecord).toHaveBeenCalledWith('ws_1', 'user_op');
    expect(workspaceMocks.clearSavedActiveWorkspaceId).toHaveBeenCalledWith('user_op');
  });
});
