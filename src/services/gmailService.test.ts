import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GmailAuthRequiredError, sendGmailInviteEmail } from '@/src/services/gmailService';

const draft = {
  to: 'convidado@empresa.com',
  subject: 'Convite ContaCerta',
  body: 'Olá, acesse o link para participar.',
};

describe('gmailService', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('sends raw MIME payload with Bearer token and returns message id', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({ id: 'msg_123' }),
    });
    vi.stubGlobal('fetch', fetchMock);

    await expect(sendGmailInviteEmail('tok_abc', draft)).resolves.toEqual({ id: 'msg_123' });
    expect(fetchMock).toHaveBeenCalledWith(
      'https://gmail.googleapis.com/gmail/v1/users/me/messages/send',
      expect.objectContaining({
        method: 'POST',
        headers: {
          Authorization: 'Bearer tok_abc',
          'Content-Type': 'application/json',
        },
      })
    );

    fetchMock.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({}),
    });
    await expect(sendGmailInviteEmail('tok_abc', draft)).resolves.toEqual({ id: '' });
  });

  it('throws GmailAuthRequiredError on HTTP 401 and 403', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 401 })
      .mockResolvedValueOnce({ ok: false, status: 403 });
    vi.stubGlobal('fetch', fetchMock);

    await expect(sendGmailInviteEmail('expired', draft)).rejects.toBeInstanceOf(GmailAuthRequiredError);
    await expect(sendGmailInviteEmail('denied', draft)).rejects.toBeInstanceOf(GmailAuthRequiredError);
  });

  it('surfaces Gmail API error message or HTTP status fallback on non-auth failures', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 500,
        json: async () => ({ error: { message: 'Quota exceeded' } }),
      })
      .mockResolvedValueOnce({
        ok: false,
        status: 502,
        json: async () => {
          throw new Error('invalid json');
        },
      });
    vi.stubGlobal('fetch', fetchMock);

    await expect(sendGmailInviteEmail('tok', draft)).rejects.toThrow(
      'Não foi possível enviar o e-mail pelo Gmail: Quota exceeded'
    );
    await expect(sendGmailInviteEmail('tok', draft)).rejects.toThrow(
      'Não foi possível enviar o e-mail pelo Gmail (HTTP 502).'
    );
  });
});
