import { useCallback, useMemo, useRef } from 'react';
import { usePersistOnHide } from '@/src/hooks/usePersistOnHide';
import { usePlatformAdminForm } from '@/src/hooks/team/usePlatformAdminForm';
import { useTeamInvites } from '@/src/hooks/team/useTeamInvites';
import type { PlatformAdminInput, WorkspaceInvite, WorkspaceRole } from '@/src/types/ledger';

interface UseTeamAccessOptions {
  onInviteMember: (email: string, role: Exclude<WorkspaceRole, 'admin'>) => Promise<WorkspaceInvite>;
  onAuthorizeGmailSend: () => Promise<string>;
  onClearGmailAccess: () => void;
  onCreatePlatformAdmin?: (input: PlatformAdminInput) => Promise<void>;
  onUpdatePlatformAdmin?: (adminId: string, input: PlatformAdminInput) => Promise<void>;
  onDeletePlatformAdmin?: (adminId: string) => Promise<void>;
}

/**
 * Gerencia convites de equipe, envio via Gmail com retry de autorização e CRUD de administradores Master.
 */
export function useTeamAccess(options: UseTeamAccessOptions) {
  const clearPersistedRef = useRef<() => void>(() => {});
  const invites = useTeamInvites({
    onInviteMember: options.onInviteMember,
    onAuthorizeGmailSend: options.onAuthorizeGmailSend,
    onClearGmailAccess: options.onClearGmailAccess,
    onClearPersisted: () => clearPersistedRef.current(),
  });
  const admins = usePlatformAdminForm({
    onCreatePlatformAdmin: options.onCreatePlatformAdmin,
    onUpdatePlatformAdmin: options.onUpdatePlatformAdmin,
    onDeletePlatformAdmin: options.onDeletePlatformAdmin,
  });

  const persistedTeamState = useMemo(
    () => ({
      inviteEmail: invites.inviteEmail,
      inviteRole: invites.inviteRole,
      newAdminEmail: admins.newAdminEmail,
      newAdminLabel: admins.newAdminLabel,
      editingAdminId: admins.editingAdminId,
      editAdminEmail: admins.editAdminEmail,
      editAdminLabel: admins.editAdminLabel,
    }),
    [
      invites.inviteEmail, invites.inviteRole, admins.newAdminEmail, admins.newAdminLabel,
      admins.editingAdminId, admins.editAdminEmail, admins.editAdminLabel,
    ]
  );

  const restoreTeamState = useCallback(
    (saved: typeof persistedTeamState) => {
      if (!saved || typeof saved !== 'object') return;
      if (typeof saved.inviteEmail === 'string') invites.setInviteEmail(saved.inviteEmail);
      if (saved.inviteRole === 'operator' || saved.inviteRole === 'viewer') invites.setInviteRole(saved.inviteRole);
      if (typeof saved.newAdminEmail === 'string') admins.setNewAdminEmail(saved.newAdminEmail);
      if (typeof saved.newAdminLabel === 'string') admins.setNewAdminLabel(saved.newAdminLabel);
      if (saved.editingAdminId !== undefined) admins.setEditingAdminId(saved.editingAdminId);
      if (typeof saved.editAdminEmail === 'string') admins.setEditAdminEmail(saved.editAdminEmail);
      if (typeof saved.editAdminLabel === 'string') admins.setEditAdminLabel(saved.editAdminLabel);
    },
    [
      invites.setInviteEmail,
      invites.setInviteRole,
      admins.setNewAdminEmail,
      admins.setNewAdminLabel,
      admins.setEditingAdminId,
      admins.setEditAdminEmail,
      admins.setEditAdminLabel,
    ]
  );

  const { clearPersisted } = usePersistOnHide('contacerta:form:team_access', persistedTeamState, restoreTeamState);
  clearPersistedRef.current = clearPersisted;

  return {
    ...invites,
    ...admins,
  };
}
