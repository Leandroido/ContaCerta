import { describe, expect, it } from 'vitest';
import { formatAuthError, normalizeGmailAuthError } from './authErrorFormatter';

describe('authErrorFormatter', () => {
  it('retorna null quando popup foi fechado pelo usuário e traduz códigos conhecidos', () => {
    expect(formatAuthError({ code: 'auth/popup-closed-by-user' })).toBeNull();
    expect(formatAuthError({ code: 'auth/unauthorized-domain' })).toContain('Domínio não autorizado');
    expect(formatAuthError({ code: 'auth/popup-blocked' })).toContain('pop-up');
    expect(formatAuthError({ code: 'auth/network-request-failed' })).toContain('Falha de conexão');
  });

  it('normaliza erro de cancelamento de autorização do Gmail', () => {
    const err = normalizeGmailAuthError(new Error('auth/popup-closed-by-user'));
    expect(err.message).toContain('Autorização do Gmail cancelada');
  });
});
