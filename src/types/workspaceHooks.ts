import type {
  PlatformAdmin,
  UserMembership,
  Workspace,
  WorkspaceInvite,
  WorkspaceMember,
} from '@/src/types/ledger';

/**
 * Parâmetros para resolver o papel efetivo do usuário no workspace ativo.
 */
export interface ResolveActiveRoleParams {
  uid: string | null;
  workspaceId: string | null;
  activeWorkspaceOwnerId?: string | null;
  isMaster: boolean;
  members: WorkspaceMember[];
  availableWorkspaces: UserMembership[];
}

/**
 * Resultado da assinatura global de diretórios e convites do usuário autenticado.
 */
export interface WorkspaceDirectoryState {
  isBaseMaster: boolean;
  isMaster: boolean;
  ready: boolean;
  platformAdmins: PlatformAdmin[];
  memberships: UserMembership[];
  allWorkspaces: Workspace[];
  pendingInvites: WorkspaceInvite[];
}
