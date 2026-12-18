import { InviteEmailModal } from '@/src/components/InviteEmailModal';
import { PlatformAdminsSection } from '@/src/components/PlatformAdminsSection';
import { NoActiveWorkspaceCard } from '@/src/components/team/NoActiveWorkspaceCard';
import { PendingInvitesCard } from '@/src/components/team/PendingInvitesCard';
import { TeamInviteFormCard } from '@/src/components/team/TeamInviteFormCard';
import { TeamMembersSection } from '@/src/components/team/TeamMembersSection';
import { useTeamAccess } from '@/src/hooks/useTeamAccess';
import type { TeamAccessPageProps } from '@/src/types/teamAccessPage';

/**
 * Página de gestão de Equipe, Convites, Permissões (RBAC) e Administradores Master.
 */
export function TeamAccessPage({
  currentUid,
  currentUserEmail = '',
  isMaster,
  isBaseMaster = false,
  platformAdmins = [],
  onCreatePlatformAdmin,
  onUpdatePlatformAdmin,
  onDeletePlatformAdmin,
  hasGmailAccess,
  activeWorkspace,
  activeRole,
  members,
  pendingInvites,
  sentInvites,
  onInviteMember,
  onAcceptInvite,
  onDeclineInvite,
  onCancelInvite,
  onUpdateMemberRole,
  onRemoveMember,
  onAuthorizeGmailSend,
  onClearGmailAccess,
  onNavigateToSettings,
}: TeamAccessPageProps) {
  const isAdmin = activeRole === 'admin';
  const team = useTeamAccess({
    onInviteMember,
    onAuthorizeGmailSend,
    onClearGmailAccess,
    onCreatePlatformAdmin,
    onUpdatePlatformAdmin,
    onDeletePlatformAdmin,
  });

  return (
    <div className="flex flex-col gap-6">
      <div className="hidden md:block">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Equipe e Acesso Compartilhado</h1>
        <p className="text-sm text-slate-600 mt-1">
          Convide outros usuários por e-mail Google para visualizar e operar a mesma empresa em tempo real.
        </p>
      </div>

      <PendingInvitesCard
        pendingInvites={pendingInvites}
        onAcceptInvite={onAcceptInvite}
        onDeclineInvite={onDeclineInvite}
        onError={team.setMemberActionError}
      />

      {!activeWorkspace ? (
        <NoActiveWorkspaceCard isMaster={isMaster} onNavigateToSettings={onNavigateToSettings} />
      ) : (
        <>
          {isAdmin && (
            <TeamInviteFormCard
              workspaceName={activeWorkspace.name}
              inviteEmail={team.inviteEmail}
              setInviteEmail={team.setInviteEmail}
              inviteRole={team.inviteRole}
              setInviteRole={team.setInviteRole}
              inviting={team.inviting}
              inviteError={team.inviteError}
              inviteSuccess={team.inviteSuccess}
              setInviteError={team.setInviteError}
              sentInvites={sentInvites}
              copiedInviteId={team.copiedInviteId}
              onSubmit={team.handleInviteSubmit}
              onOpenEmailModal={(inv) => {
                team.setEmailSendError(null);
                team.setEmailModalInvite(inv);
              }}
              onCopyInviteMessage={team.handleCopyInviteMessage}
              onCancelInvite={onCancelInvite}
            />
          )}

          <TeamMembersSection
            memberActionError={team.memberActionError}
            members={members}
            ownerId={activeWorkspace.ownerId}
            currentUid={currentUid}
            isAdmin={isAdmin}
            confirmRemoveUid={team.confirmRemoveUid}
            setConfirmRemoveUid={team.setConfirmRemoveUid}
            onUpdateMemberRole={onUpdateMemberRole}
            onRemoveMember={onRemoveMember}
            onError={team.setMemberActionError}
          />
        </>
      )}

      {isMaster && (
        <PlatformAdminsSection
          currentUserEmail={currentUserEmail}
          isBaseMaster={isBaseMaster}
          platformAdmins={platformAdmins}
          newAdminEmail={team.newAdminEmail}
          setNewAdminEmail={team.setNewAdminEmail}
          newAdminLabel={team.newAdminLabel}
          setNewAdminLabel={team.setNewAdminLabel}
          savingAdmin={team.savingAdmin}
          editingAdminId={team.editingAdminId}
          setEditingAdminId={team.setEditingAdminId}
          editAdminEmail={team.editAdminEmail}
          setEditAdminEmail={team.setEditAdminEmail}
          editAdminLabel={team.editAdminLabel}
          setEditAdminLabel={team.setEditAdminLabel}
          confirmDeleteAdminId={team.confirmDeleteAdminId}
          setConfirmDeleteAdminId={team.setConfirmDeleteAdminId}
          adminFeedback={team.adminFeedback}
          setAdminFeedback={team.setAdminFeedback}
          canCreateAdmin={Boolean(onCreatePlatformAdmin)}
          canUpdateAdmin={Boolean(onUpdatePlatformAdmin)}
          canDeleteAdmin={Boolean(onDeletePlatformAdmin)}
          onCreateSubmit={team.handleCreateAdminSubmit}
          onSaveEdit={team.handleSaveAdminEdit}
          onDelete={team.handleDeleteAdmin}
        />
      )}

      <InviteEmailModal
        invite={team.emailModalInvite}
        draft={team.emailDraftPreview}
        emailSendError={team.emailSendError}
        sendingEmail={team.sendingEmail}
        copiedInviteId={team.copiedInviteId}
        hasGmailAccess={hasGmailAccess}
        onClose={() => team.setEmailModalInvite(null)}
        onCopy={team.handleCopyInviteMessage}
        onConfirmSendGmail={team.handleConfirmSendGmail}
      />
    </div>
  );
}
