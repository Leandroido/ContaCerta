import React, { useCallback, useMemo, useState } from 'react';
import { usePersistOnHide } from '@/src/hooks/usePersistOnHide';
import { GmailAuthRequiredError, sendGmailInviteEmail } from '@/src/services/gmailService';
import { buildInviteEmailDraft } from '@/src/utils/inviteEmail';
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
export function useTeamAccess({
  onInviteMember,
  onAuthorizeGmailSend,
  onClearGmailAccess,
  onCreatePlatformAdmin,
  onUpdatePlatformAdmin,
  onDeletePlatformAdmin,
}: UseTeamAccessOptions) {
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<Exclude<WorkspaceRole, 'admin'>>('operator');
  const [inviting, setInviting] = useState(false);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [inviteSuccess, setInviteSuccess] = useState<string | null>(null);

  const [emailModalInvite, setEmailModalInvite] = useState<WorkspaceInvite | null>(null);
  const [sendingEmail, setSendingEmail] = useState(false);
  const [emailSendError, setEmailSendError] = useState<string | null>(null);
  const [copiedInviteId, setCopiedInviteId] = useState<string | null>(null);

  const [confirmRemoveUid, setConfirmRemoveUid] = useState<string | null>(null);
  const [memberActionError, setMemberActionError] = useState<string | null>(null);

  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminLabel, setNewAdminLabel] = useState('');
  const [savingAdmin, setSavingAdmin] = useState(false);
  const [editingAdminId, setEditingAdminId] = useState<string | null>(null);
  const [editAdminEmail, setEditAdminEmail] = useState('');
  const [editAdminLabel, setEditAdminLabel] = useState('');
  const [confirmDeleteAdminId, setConfirmDeleteAdminId] = useState<string | null>(null);
  const [adminFeedback, setAdminFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const persistedTeamState = useMemo(
    () => ({
      inviteEmail,
      inviteRole,
      newAdminEmail,
      newAdminLabel,
      editingAdminId,
      editAdminEmail,
      editAdminLabel,
    }),
    [inviteEmail, inviteRole, newAdminEmail, newAdminLabel, editingAdminId, editAdminEmail, editAdminLabel]
  );

  const restoreTeamState = useCallback((saved: typeof persistedTeamState) => {
    if (!saved || typeof saved !== 'object') return;
    if (typeof saved.inviteEmail === 'string') setInviteEmail(saved.inviteEmail);
    if (saved.inviteRole === 'operator' || saved.inviteRole === 'viewer') setInviteRole(saved.inviteRole);
    if (typeof saved.newAdminEmail === 'string') setNewAdminEmail(saved.newAdminEmail);
    if (typeof saved.newAdminLabel === 'string') setNewAdminLabel(saved.newAdminLabel);
    if (saved.editingAdminId !== undefined) setEditingAdminId(saved.editingAdminId);
    if (typeof saved.editAdminEmail === 'string') setEditAdminEmail(saved.editAdminEmail);
    if (typeof saved.editAdminLabel === 'string') setEditAdminLabel(saved.editAdminLabel);
  }, []);

  const { clearPersisted } = usePersistOnHide('contacerta:form:team_access', persistedTeamState, restoreTeamState);

  const appUrl = typeof window !== 'undefined' ? window.location.origin : '';
  const emailDraftPreview = emailModalInvite ? buildInviteEmailDraft(emailModalInvite, appUrl) : null;

  async function handleInviteSubmit(e: React.FormEvent) {
    e.preventDefault();
    setInviteError(null);
    setInviteSuccess(null);
    setInviting(true);
    try {
      const createdInvite = await onInviteMember(inviteEmail, inviteRole);
      clearPersisted();
      setInviteSuccess(
        `Convite registrado para ${createdInvite.invitedEmail}. Confirme abaixo o envio do e-mail via Gmail ou copie o link de acesso.`
      );
      setInviteEmail('');
      setEmailSendError(null);
      setEmailModalInvite(createdInvite);
    } catch (err) {
      setInviteError(err instanceof Error ? err.message : 'Não foi possível criar o convite.');
    } finally {
      setInviting(false);
    }
  }

  async function handleCopyInviteMessage(invite: WorkspaceInvite) {
    const draft = buildInviteEmailDraft(invite, appUrl);
    try {
      await navigator.clipboard.writeText(`${draft.subject}\n\n${draft.body}`);
      setCopiedInviteId(invite.id);
      setTimeout(() => setCopiedInviteId((prev) => (prev === invite.id ? null : prev)), 2500);
    } catch {
      const msg = 'Seu navegador bloqueou a cópia automática. Use o envio por Gmail ou selecione o texto manualmente.';
      setInviteError(msg);
      if (emailModalInvite) {
        setEmailSendError(msg);
      }
    }
  }

  async function handleConfirmSendGmail() {
    if (!emailModalInvite) return;
    setEmailSendError(null);
    setSendingEmail(true);
    const draft = buildInviteEmailDraft(emailModalInvite, appUrl);

    try {
      let token = await onAuthorizeGmailSend();
      try {
        await sendGmailInviteEmail(token, draft);
      } catch (err) {
        if (err instanceof GmailAuthRequiredError) {
          onClearGmailAccess();
          token = await onAuthorizeGmailSend();
          await sendGmailInviteEmail(token, draft);
        } else {
          throw err;
        }
      }
      setInviteSuccess(`E-mail de convite enviado pelo Gmail para ${emailModalInvite.invitedEmail}.`);
      setEmailModalInvite(null);
    } catch (err) {
      setEmailSendError(err instanceof Error ? err.message : 'Falha ao enviar o e-mail pelo Gmail.');
    } finally {
      setSendingEmail(false);
    }
  }

  async function handleCreateAdminSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!onCreatePlatformAdmin) return;
    setAdminFeedback(null);
    setSavingAdmin(true);
    try {
      await onCreatePlatformAdmin({ email: newAdminEmail, label: newAdminLabel });
      setNewAdminEmail('');
      setNewAdminLabel('');
      setAdminFeedback({ type: 'success', text: 'Administrador Master salvo no banco de dados.' });
    } catch (err) {
      setAdminFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Não foi possível cadastrar o administrador Master.',
      });
    } finally {
      setSavingAdmin(false);
    }
  }

  async function handleSaveAdminEdit(adminId: string) {
    if (!onUpdatePlatformAdmin) return;
    setAdminFeedback(null);
    setSavingAdmin(true);
    try {
      await onUpdatePlatformAdmin(adminId, { email: editAdminEmail, label: editAdminLabel });
      setEditingAdminId(null);
      setAdminFeedback({ type: 'success', text: 'Administrador Master atualizado.' });
    } catch (err) {
      setAdminFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Não foi possível atualizar o administrador Master.',
      });
    } finally {
      setSavingAdmin(false);
    }
  }

  async function handleDeleteAdmin(adminId: string) {
    if (!onDeletePlatformAdmin) return;
    setAdminFeedback(null);
    setSavingAdmin(true);
    try {
      await onDeletePlatformAdmin(adminId);
      setConfirmDeleteAdminId(null);
      setAdminFeedback({ type: 'success', text: 'Administrador Master removido do banco de dados.' });
    } catch (err) {
      setAdminFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Não foi possível remover o administrador Master.',
      });
    } finally {
      setSavingAdmin(false);
    }
  }

  return {
    inviteEmail,
    setInviteEmail,
    inviteRole,
    setInviteRole,
    inviting,
    inviteError,
    setInviteError,
    inviteSuccess,
    emailModalInvite,
    setEmailModalInvite,
    emailDraftPreview,
    sendingEmail,
    emailSendError,
    setEmailSendError,
    copiedInviteId,
    confirmRemoveUid,
    setConfirmRemoveUid,
    memberActionError,
    setMemberActionError,
    newAdminEmail,
    setNewAdminEmail,
    newAdminLabel,
    setNewAdminLabel,
    savingAdmin,
    editingAdminId,
    setEditingAdminId,
    editAdminEmail,
    setEditAdminEmail,
    editAdminLabel,
    setEditAdminLabel,
    confirmDeleteAdminId,
    setConfirmDeleteAdminId,
    adminFeedback,
    setAdminFeedback,
    handleInviteSubmit,
    handleCopyInviteMessage,
    handleConfirmSendGmail,
    handleCreateAdminSubmit,
    handleSaveAdminEdit,
    handleDeleteAdmin,
  };
}
