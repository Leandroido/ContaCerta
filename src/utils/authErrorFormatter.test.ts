import { describe, expect, it } from 'vitest';
import { formatAuthError, normalizeGmailAuthError } from './authErrorFormatter';

describe('authErrorFormatter', () => {
  it('retorna null quando popup foi fechado pelo usuário e traduz códigos conhecidos', () => {
    expect(formatAuthError({ code: 'auth/popup-closed-by-user' })).toBeNull();
    expect(formatAuthError({ code: 'auth/unauthorized-domain' })).toContain('Domínio não autorizado');
    expect(formatAuthError({ code: 'auth/popup-blocked' })).toContain('pop-up');
    expect(formatAuthError({ code: 'auth/network-request-failed' })).toContain('Falha de conexão');
    expect(formatAuthError({ code: 'auth/invalid-api-key' })).toContain('Chave de API');
    expect(formatAuthError({ code: 'auth/operation-not-allowed' })).toContain('não está ativado');
    expect(formatAuthError({ message: 'Configuração do Firebase ausente no ambiente' })).toBe(
      'Configuração do Firebase ausente no ambiente'
    );
    expect(formatAuthError({ code: 'auth/other', message: 'Falha X' })).toContain('Falha X (auth/other)');
    expect(formatAuthError(null)).toBeNull();
  });

  it('normaliza erro de cancelamento e erro genérico de autorização do Gmail', () => {
    const err = normalizeGmailAuthError(new Error('auth/popup-closed-by-user'));
    expect(err.message).toContain('Autorização do Gmail cancelada');

    const original = new Error('Falha OAuth');
    expect(normalizeGmailAuthError(original)).toBe(original);
    expect(normalizeGmailAuthError('string').message).toContain('Não foi possível conectar');
  });
});
