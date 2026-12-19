import { describe, expect, it } from 'vitest';
import {
  buildInviteEmailDraft,
  buildRawGmailMimeMessage,
  utf8ToBase64,
  utf8ToBase64Url,
} from '@/src/utils/inviteEmail';

describe('inviteEmail', () => {
  it('codifica UTF-8 em base64 e base64url sem padding', () => {
    expect(utf8ToBase64('Olá!')).toBeTruthy();
    const urlEncoded = utf8ToBase64Url('a+b/c=ção');
    expect(urlEncoded).not.toMatch(/[+/=]/);
  });

  it('monta rascunho de convite com papel traduzido e URL limpa', () => {
    const draft = buildInviteEmailDraft(
      {
        invitedEmail: 'novo@empresa.com',
        workspaceName: 'Padaria Sol',
        invitedByEmail: 'admin@empresa.com',
        role: 'operator',
      },
      'https://app.contacerta.com///'
    );

    expect(draft.to).toBe('novo@empresa.com');
    expect(draft.subject).toContain('Padaria Sol');
    expect(draft.body).toContain('Operador');
    expect(draft.body).toContain('https://app.contacerta.com\n');
  });

  it('gera mensagem MIME crua em base64url válida', () => {
    const raw = buildRawGmailMimeMessage({
      to: 'a@b.com',
      subject: 'Convite ação',
      body: 'Corpo do e-mail',
    });
    expect(raw.length).toBeGreaterThan(20);
    expect(raw).not.toMatch(/[+/=]/);
  });
});
