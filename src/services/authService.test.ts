import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { User, UserCredential } from 'firebase/auth';

const authMocks = vi.hoisted(() => ({
  onAuthStateChanged: vi.fn(),
  signInWithPopup: vi.fn(),
  reauthenticateWithPopup: vi.fn(),
  signOut: vi.fn(),
  credentialFromResult: vi.fn(),
}));

const firebaseMocks = vi.hoisted(() => ({
  auth: {
    app: { options: { apiKey: 'test-api-key' as string | undefined } },
    currentUser: null as User | null,
  },
  googleProvider: { id: 'google-provider' },
  gmailProvider: {
    id: 'gmail-provider',
    setCustomParameters: vi.fn(),
  },
}));

vi.mock('firebase/auth', () => ({
  GoogleAuthProvider: {
    credentialFromResult: authMocks.credentialFromResult,
  },
  onAuthStateChanged: authMocks.onAuthStateChanged,
  reauthenticateWithPopup: authMocks.reauthenticateWithPopup,
  signInWithPopup: authMocks.signInWithPopup,
  signOut: authMocks.signOut,
}));

vi.mock('@/src/services/firebase', () => firebaseMocks);

import {
  clearCachedGmailAccessToken,
  isAuthConfigured,
  requestGmailSendAccessToken,
  signInWithGooglePopup,
  signOutFirebaseUser,
  subscribeAuthState,
} from '@/src/services/authService';

describe('authService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    clearCachedGmailAccessToken();
    firebaseMocks.auth.app.options.apiKey = 'test-api-key';
    firebaseMocks.auth.currentUser = null;
  });

  it('delega inscrição de estado de autenticação ao Firebase Auth', () => {
    const unsubscribe = vi.fn();
    const callback = vi.fn();
    authMocks.onAuthStateChanged.mockReturnValueOnce(unsubscribe);

    const result = subscribeAuthState(callback);

    expect(authMocks.onAuthStateChanged).toHaveBeenCalledWith(firebaseMocks.auth, callback);
    expect(result).toBe(unsubscribe);
  });

  it('detecta corretamente se o Firebase Auth está configurado', () => {
    expect(isAuthConfigured()).toBe(true);

    firebaseMocks.auth.app.options.apiKey = '';
    expect(isAuthConfigured()).toBe(false);
  });

  it('bloqueia login com Google quando a apiKey está ausente e realiza popup quando configurada', async () => {
    firebaseMocks.auth.app.options.apiKey = undefined;
    await expect(signInWithGooglePopup()).rejects.toThrow(
      'Configuração do Firebase ausente no ambiente local'
    );
    expect(authMocks.signInWithPopup).not.toHaveBeenCalled();

    firebaseMocks.auth.app.options.apiKey = 'test-api-key';
    authMocks.signInWithPopup.mockResolvedValueOnce({} as UserCredential);
    await signInWithGooglePopup();

    expect(authMocks.signInWithPopup).toHaveBeenCalledWith(
      firebaseMocks.auth,
      firebaseMocks.googleProvider
    );
  });

  it('obtém token Gmail via signInWithPopup quando não há usuário e reutiliza cache em memória', async () => {
    const fakeResult = { user: { uid: 'u1' } } as UserCredential;
    authMocks.signInWithPopup.mockResolvedValueOnce(fakeResult);
    authMocks.credentialFromResult.mockReturnValueOnce({ accessToken: 'gmail-token-123' });

    const firstToken = await requestGmailSendAccessToken();
    const secondToken = await requestGmailSendAccessToken();

    expect(firstToken).toBe('gmail-token-123');
    expect(secondToken).toBe('gmail-token-123');
    expect(firebaseMocks.gmailProvider.setCustomParameters).toHaveBeenCalledWith({
      prompt: 'consent',
    });
    expect(authMocks.signInWithPopup).toHaveBeenCalledTimes(1);
    expect(authMocks.reauthenticateWithPopup).not.toHaveBeenCalled();
  });

  it('reautentica usuário atual com login_hint quando há e-mail autenticado', async () => {
    const currentUser = { uid: 'u1', email: 'contato@empresa.com' } as User;
    firebaseMocks.auth.currentUser = currentUser;
    const fakeResult = { user: currentUser } as UserCredential;
    authMocks.reauthenticateWithPopup.mockResolvedValueOnce(fakeResult);
    authMocks.credentialFromResult.mockReturnValueOnce({ accessToken: 'reauth-token-456' });

    const token = await requestGmailSendAccessToken();

    expect(token).toBe('reauth-token-456');
    expect(firebaseMocks.gmailProvider.setCustomParameters).toHaveBeenCalledWith({
      login_hint: 'contato@empresa.com',
      prompt: 'consent',
    });
    expect(authMocks.reauthenticateWithPopup).toHaveBeenCalledWith(
      currentUser,
      firebaseMocks.gmailProvider
    );
  });

  it('reautentica sem login_hint quando usuário atual não possui e-mail', async () => {
    const currentUser = { uid: 'u2', email: null } as User;
    firebaseMocks.auth.currentUser = currentUser;
    authMocks.reauthenticateWithPopup.mockResolvedValueOnce({} as UserCredential);
    authMocks.credentialFromResult.mockReturnValueOnce({ accessToken: 'token-no-email' });

    const token = await requestGmailSendAccessToken();

    expect(token).toBe('token-no-email');
    expect(firebaseMocks.gmailProvider.setCustomParameters).toHaveBeenCalledWith({
      prompt: 'consent',
    });
  });

  it('lança erro quando o provedor não retorna accessToken do Gmail', async () => {
    authMocks.signInWithPopup.mockResolvedValueOnce({} as UserCredential);
    authMocks.credentialFromResult.mockReturnValueOnce(null);

    await expect(requestGmailSendAccessToken()).rejects.toThrow(
      'Não foi possível obter a autorização de envio do Gmail.'
    );
  });

  it('limpa o token em cache ao sair da conta', async () => {
    authMocks.signInWithPopup.mockResolvedValue({} as UserCredential);
    authMocks.credentialFromResult
      .mockReturnValueOnce({ accessToken: 'token-inicial' })
      .mockReturnValueOnce({ accessToken: 'token-novo' });
    authMocks.signOut.mockResolvedValueOnce(undefined);

    const first = await requestGmailSendAccessToken();
    await signOutFirebaseUser();
    const afterSignOut = await requestGmailSendAccessToken();

    expect(first).toBe('token-inicial');
    expect(afterSignOut).toBe('token-novo');
    expect(authMocks.signOut).toHaveBeenCalledWith(firebaseMocks.auth);
    expect(authMocks.signInWithPopup).toHaveBeenCalledTimes(2);
  });
});
