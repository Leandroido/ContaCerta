import {
  GoogleAuthProvider,
  onAuthStateChanged,
  reauthenticateWithPopup,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { auth, gmailProvider, googleProvider } from '@/src/services/firebase';

// Cache exclusivo em memória para o token OAuth do Gmail (nunca persistido em localStorage/sessionStorage por segurança).
let cachedGmailAccessToken: string | null = null;

export function subscribeAuthState(callback: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, callback);
}

export function isAuthConfigured(): boolean {
  return Boolean(auth.app.options.apiKey);
}

export async function signInWithGooglePopup(): Promise<void> {
  if (!auth.app.options.apiKey) {
    throw new Error(
      'Configuração do Firebase ausente no ambiente local. Crie o arquivo .env ou firebase-applet-config.json com suas chaves.'
    );
  }
  await signInWithPopup(auth, googleProvider);
}

export async function requestGmailSendAccessToken(): Promise<string> {
  if (cachedGmailAccessToken) {
    return cachedGmailAccessToken;
  }

  if (auth.currentUser?.email) {
    gmailProvider.setCustomParameters({
      login_hint: auth.currentUser.email,
      prompt: 'consent',
    });
  } else {
    gmailProvider.setCustomParameters({ prompt: 'consent' });
  }

  const result = auth.currentUser
    ? await reauthenticateWithPopup(auth.currentUser, gmailProvider)
    : await signInWithPopup(auth, gmailProvider);

  const credential = GoogleAuthProvider.credentialFromResult(result);
  if (!credential?.accessToken) {
    throw new Error('Não foi possível obter a autorização de envio do Gmail.');
  }

  cachedGmailAccessToken = credential.accessToken;
  return cachedGmailAccessToken;
}

export function clearCachedGmailAccessToken(): void {
  cachedGmailAccessToken = null;
}

export async function signOutFirebaseUser(): Promise<void> {
  cachedGmailAccessToken = null;
  await signOut(auth);
}
