import { WORKSPACE_ROLE_LABELS } from '@/src/utils/constants';
import type { WorkspaceInvite } from '@/src/types/ledger';

export interface InviteEmailDraft {
  to: string;
  subject: string;
  body: string;
}

export function utf8ToBase64(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export function utf8ToBase64Url(str: string): string {
  return utf8ToBase64(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function buildInviteEmailDraft(
  invite: Pick<WorkspaceInvite, 'invitedEmail' | 'workspaceName' | 'invitedByEmail' | 'role'>,
  appUrl: string
): InviteEmailDraft {
  const roleLabel = WORKSPACE_ROLE_LABELS[invite.role] ?? invite.role;
  const cleanUrl = appUrl.replace(/\/+$/, '');
  const subject = `Convite para acessar ${invite.workspaceName} no ContaCerta`;
  const body = [
    'Olá!',
    '',
    `Você foi convidado por ${invite.invitedByEmail} para acessar a empresa "${invite.workspaceName}" no ContaCerta com o perfil de ${roleLabel}.`,
    '',
    'Para entrar e aceitar o convite:',
    `1. Acesse o sistema pelo link: ${cleanUrl}`,
    `2. Clique em "Entrar com Google" usando este e-mail (${invite.invitedEmail})`,
    '3. Clique em "Aceitar Acesso" no aviso exibido na tela inicial ou em Equipe e Acesso',
    '',
    'Atenciosamente,',
    'ContaCerta',
  ].join('\n');

  return {
    to: invite.invitedEmail,
    subject,
    body,
  };
}

export function buildRawGmailMimeMessage(draft: InviteEmailDraft): string {
  const encodedSubject = `=?UTF-8?B?${utf8ToBase64(draft.subject)}?=`;
  const encodedBody = utf8ToBase64(draft.body);
  const mime = [
    `To: ${draft.to}`,
    `Subject: ${encodedSubject}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: base64',
    '',
    encodedBody,
  ].join('\r\n');

  return utf8ToBase64Url(mime);
}
