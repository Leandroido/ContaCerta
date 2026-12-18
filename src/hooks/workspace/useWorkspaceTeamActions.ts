import {
  acceptWorkspaceInviteRecord,
  clearSavedActiveWorkspaceId,
  createWorkspaceInviteRecord,
  deleteWorkspaceInviteRecord,
  removeWorkspaceMemberRecord,
  updateWorkspaceMemberRoleRecord,
} from '@/src/services/workspaceService';
import type { Workspace, WorkspaceInvite, WorkspaceMember, WorkspaceRole } from '@/src/types/ledger';

interface UseWorkspaceTeamActionsParams {
  uid: string | null;
  hasUser: boolean;
  displayName: string | null | undefined;
  userEmailLower: string;
  activeWorkspaceId: string | null;
  activeWorkspace: Workspace | null;
  members: WorkspaceMember[];
  sentInvites: WorkspaceInvite[];
  selectWorkspace: (workspaceId: string) => void;
  clearActiveWorkspaceSelection: () => void;
}

/** Agrupa ações de convites e gestão de membros/papéis do workspace ativo. */
export function useWorkspaceTeamActions(params: UseWorkspaceTeamActionsParams) {
  const {
    uid,
    hasUser,
    displayName,
    userEmailLower,
    activeWorkspaceId,
    activeWorkspace,
    members,
    sentInvites,
    selectWorkspace,
    clearActiveWorkspaceSelection,
  } = params;

  async function inviteMember(rawEmail: string, role: Exclude<WorkspaceRole, 'admin'>): Promise<WorkspaceInvite> {
    if (!uid || !activeWorkspaceId || !activeWorkspace) throw new Error('Espaço não carregado.');
    return createWorkspaceInviteRecord({
      uid,
      userEmailLower,
      workspace: activeWorkspace,
      rawEmail,
      role,
      members,
      sentInvites,
    });
  }

  async function acceptInvite(invite: WorkspaceInvite): Promise<void> {
    if (!uid || !hasUser) throw new Error('Usuário não autenticado.');
    await acceptWorkspaceInviteRecord({ uid, userEmailLower, displayName, invite });
    selectWorkspace(invite.workspaceId);
  }

  async function declineInvite(inviteId: string): Promise<void> {
    await deleteWorkspaceInviteRecord(inviteId);
  }

  async function cancelInvite(inviteId: string): Promise<void> {
    await deleteWorkspaceInviteRecord(inviteId);
  }

  async function updateMemberRole(memberUid: string, role: WorkspaceRole): Promise<void> {
    if (!activeWorkspaceId) return;
    const member = members.find((item) => item.uid === memberUid);
    if (!member) return;
    await updateWorkspaceMemberRoleRecord(activeWorkspaceId, memberUid, role, member.displayName);
  }

  async function removeMember(memberUid: string): Promise<void> {
    if (!activeWorkspaceId) return;
    await removeWorkspaceMemberRecord(activeWorkspaceId, memberUid);
    if (memberUid === uid && uid) {
      clearSavedActiveWorkspaceId(uid);
      clearActiveWorkspaceSelection();
    }
  }

  return { inviteMember, acceptInvite, declineInvite, cancelInvite, updateMemberRole, removeMember };
}
