import React, { useState } from 'react';
import { GmailAuthRequiredError, sendGmailInviteEmail } from '@/src/services/gmailService';
import type { WorkspaceInvite, WorkspaceRole } from '@/src/types/ledger';
import { buildInviteEmailDraft } from '@/src/utils/inviteEmail';

interface UseTeamInvitesOptions {
  onInviteMember: (email: string, role: Exclude<WorkspaceRole, 'admin'>) => Promise<WorkspaceInvite>;
  onAuthorizeGmailSend: () => Promise<string>;
  onClearGmailAccess: () => void;
  onClearPersisted: () => void;
}

/**
 * Gerencia criação de convites de equipe, pré-visualização, cópia de link e envio via Gmail.
 */
export function useTeamInvites({
  onInviteMember,
  onAuthorizeGmailSend,
  onClearGmailAccess,
  onClearPersisted,
}: UseTeamInvitesOptions) {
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

  const appUrl = typeof window !== 'undefined' ? window.location.origin : '';
  const emailDraftPreview = emailModalInvite ? buildInviteEmailDraft(emailModalInvite, appUrl) : null;

  async function handleInviteSubmit(e: React.FormEvent) {
    e.preventDefault();
    setInviteError(null);
    setInviteSuccess(null);
    setInviting(true);
    try {
      const createdInvite = await onInviteMember(inviteEmail, inviteRole);
      onClearPersisted();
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
      if (emailModalInvite) setEmailSendError(msg);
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

  return {
    inviteEmail, setInviteEmail, inviteRole, setInviteRole, inviting, inviteError, setInviteError,
    inviteSuccess, emailModalInvite, setEmailModalInvite, emailDraftPreview, sendingEmail,
    emailSendError, setEmailSendError, copiedInviteId, confirmRemoveUid, setConfirmRemoveUid,
    memberActionError, setMemberActionError, handleInviteSubmit, handleCopyInviteMessage,
    handleConfirmSendGmail,
  };
}
