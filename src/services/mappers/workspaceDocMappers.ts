import type { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import { timestampToMs } from '@/src/services/mappers/firestoreBatchHelpers';
import type {
  AppErrorLogEntry, AppErrorSource, PlatformAdmin, UserMembership,
  Workspace, WorkspaceInvite, WorkspaceMember, WorkspaceRole,
} from '@/src/types/ledger';

/** Mapeia documento de administrador Master delegado. */
export function mapPlatformAdminDoc(d: QueryDocumentSnapshot<DocumentData>): PlatformAdmin {
  const data = d.data();
  return {
    id: d.id,
    ownerId: String(data.ownerId ?? ''),
    email: String(data.email ?? '').trim().toLowerCase(),
    label: String(data.label ?? ''),
    createdAtMs: timestampToMs(data.createdAt),
    updatedAtMs: timestampToMs(data.updatedAt),
  };
}

/** Mapeia vínculo de empresa pertencente ao usuário. */
export function mapMembershipDoc(d: QueryDocumentSnapshot<DocumentData>): UserMembership {
  const data = d.data();
  return {
    workspaceId: String(data.workspaceId ?? d.id),
    workspaceName: String(data.workspaceName ?? 'Empresa'),
    role: (data.role as WorkspaceRole) ?? 'viewer',
    joinedAtMs: timestampToMs(data.joinedAt),
  };
}

/** Mapeia dados básicos de uma empresa (workspace). */
export function mapWorkspaceDoc(id: string, data: DocumentData): Workspace {
  return {
    id,
    ownerId: String(data.ownerId ?? ''),
    name: String(data.name ?? 'Empresa'),
    pixKey: String(data.pixKey ?? ''),
    createdAtMs: timestampToMs(data.createdAt),
    updatedAtMs: timestampToMs(data.updatedAt),
  };
}

/** Mapeia membro de uma empresa com papel RBAC. */
export function mapWorkspaceMemberDoc(
  d: QueryDocumentSnapshot<DocumentData>,
  fallbackWorkspaceId: string
): WorkspaceMember {
  const data = d.data();
  return {
    workspaceId: String(data.workspaceId ?? fallbackWorkspaceId),
    uid: String(data.uid ?? d.id),
    email: String(data.email ?? ''),
    displayName: String(data.displayName ?? ''),
    role: (data.role as WorkspaceRole) ?? 'viewer',
    inviteId: String(data.inviteId ?? ''),
    joinedAtMs: timestampToMs(data.joinedAt),
  };
}

/** Mapeia convite de acesso enviado ou pendente. */
export function mapWorkspaceInviteDoc(d: QueryDocumentSnapshot<DocumentData>): WorkspaceInvite {
  const data = d.data();
  return {
    id: d.id,
    workspaceId: String(data.workspaceId ?? ''),
    workspaceName: String(data.workspaceName ?? 'Empresa'),
    invitedEmail: String(data.invitedEmail ?? ''),
    role: (data.role === 'viewer' ? 'viewer' : 'operator') as WorkspaceInvite['role'],
    invitedByUid: String(data.invitedByUid ?? ''),
    invitedByEmail: String(data.invitedByEmail ?? ''),
    status: (data.status === 'accepted' ? 'accepted' : 'pending') as WorkspaceInvite['status'],
    createdAtMs: timestampToMs(data.createdAt),
  };
}

/** Mapeia registro de erro salvo na nuvem. */
export function mapCloudErrorLogDoc(
  d: QueryDocumentSnapshot<DocumentData>,
  workspaceId: string
): AppErrorLogEntry {
  const data = d.data();
  return {
    id: d.id,
    workspaceId,
    ownerId: String(data.ownerId ?? ''),
    userEmail: String(data.userEmail ?? ''),
    source: String(data.source ?? 'runtime') as AppErrorSource,
    operation: String(data.operation ?? ''),
    path: String(data.path ?? ''),
    message: String(data.message ?? ''),
    details: String(data.details ?? ''),
    buildId: String(data.buildId ?? ''),
    createdAtMs: timestampToMs(data.createdAt),
    origin: 'cloud',
  };
}
