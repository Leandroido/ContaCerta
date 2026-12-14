import { WORKSPACE_ROLE_LABELS } from '@/src/lib/ledger';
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

export class GmailAuthRequiredError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GmailAuthRequiredError';
  }
}

export async function sendGmailInviteEmail(
  accessToken: string,
  draft: InviteEmailDraft
): Promise<{ id: string }> {
  const raw = buildRawGmailMimeMessage(draft);
  const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ raw }),
  });

  if (res.status === 401 || res.status === 403) {
    throw new GmailAuthRequiredError(
      'Permissão do Gmail expirada ou ausente. Autorize o envio de e-mail novamente.'
    );
  }

  if (!res.ok) {
    let detail = '';
    try {
      const errJson = (await res.json()) as { error?: { message?: string } };
      detail = errJson?.error?.message ?? '';
    } catch {
      detail = '';
    }
    throw new Error(
      detail
        ? `Não foi possível enviar o e-mail pelo Gmail: ${detail}`
        : `Não foi possível enviar o e-mail pelo Gmail (HTTP ${res.status}).`
    );
  }

  const data = (await res.json()) as { id?: string };
  return { id: data.id ?? '' };
}
