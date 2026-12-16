import { buildRawGmailMimeMessage, type InviteEmailDraft } from '@/src/utils/inviteEmail';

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
