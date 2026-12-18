import type { PlatformAdmin, UserMembership, Workspace } from '@/src/types/ledger';
import type { ResolveActiveRoleParams } from '@/src/types/workspaceHooks';
import { isMasterEmail } from '@/src/utils/ledger';

/** Verifica se o usuário autenticado corresponde ao e-mail Master principal. */
export function computeIsBaseMaster(emailVerified?: boolean, email?: string | null): boolean {
  return Boolean(emailVerified && isMasterEmail(email));
}

/** Verifica se o usuário autenticado possui privilégios Master globais. */
export function computeIsMaster(
  emailVerified: boolean | undefined,
  email: string | null | undefined,
  platformAdmins: PlatformAdmin[]
): boolean {
  return Boolean(
    emailVerified &&
      isMasterEmail(
        email,
        platformAdmins.map((admin) => admin.email)
      )
  );
}

/** Consolida os workspaces disponíveis para o usuário atual (incluindo visão global do Master). */
export function resolveAvailableWorkspaces(
  isMaster: boolean,
  allWorkspaces: Workspace[],
  memberships: UserMembership[]
): UserMembership[] {
  if (!isMaster || allWorkspaces.length === 0) {
    return memberships;
  }

  const map = new Map<string, UserMembership>();
  for (const membership of memberships) {
    map.set(membership.workspaceId, membership);
  }
  for (const workspace of allWorkspaces) {
    if (!map.has(workspace.id)) {
      map.set(workspace.id, {
        workspaceId: workspace.id,
        workspaceName: workspace.name,
        role: 'admin',
        joinedAtMs: workspace.createdAtMs,
      });
    }
  }

  return Array.from(map.values()).sort((a, b) =>
    a.workspaceName.localeCompare(b.workspaceName, 'pt-BR')
  );
}

/** Seleciona o workspace ativo priorizando escolha em memória, preferência salva e o primeiro disponível. */
export function resolveActiveWorkspaceId(
  ready: boolean,
  uid: string | null,
  availableWorkspaces: UserMembership[],
  activeWorkspaceId: string | null,
  savedWorkspaceId: string | null
): string | null {
  if (!ready || !uid || availableWorkspaces.length === 0) {
    return null;
  }
  if (activeWorkspaceId && availableWorkspaces.some((item) => item.workspaceId === activeWorkspaceId)) {
    return activeWorkspaceId;
  }
  if (savedWorkspaceId && availableWorkspaces.some((item) => item.workspaceId === savedWorkspaceId)) {
    return savedWorkspaceId;
  }
  return availableWorkspaces[0].workspaceId;
}

/** Determina o papel efetivo do usuário no workspace ativo (admin, operator ou viewer). */
export function resolveActiveRole(params: ResolveActiveRoleParams): 'admin' | 'operator' | 'viewer' {
  const { uid, workspaceId, activeWorkspaceOwnerId, isMaster, members, availableWorkspaces } = params;
  if (!uid || !workspaceId) return 'viewer';
  if (isMaster || activeWorkspaceOwnerId === uid || workspaceId === uid) return 'admin';
  const member = members.find((item) => item.uid === uid);
  if (member) return member.role;
  const membership = availableWorkspaces.find((item) => item.workspaceId === workspaceId);
  return membership?.role ?? 'viewer';
}
