import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  reauthenticateWithPopup,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { auth, gmailProvider, googleProvider } from '@/src/lib/firebase';

// In-memory only cache for Gmail OAuth access token (never stored in localStorage/sessionStorage)
let cachedGmailAccessToken: string | null = null;

interface AuthContextValue {
  authReady: boolean;
  user: User | null;
  authError: string | null;
  signingIn: boolean;
  hasGmailAccess: boolean;
  signInWithGoogle: () => Promise<void>;
  authorizeGmailSend: () => Promise<string>;
  clearGmailAccess: () => void;
  signOutUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function FirebaseProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [hasGmailAccess, setHasGmailAccess] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser((prev) => {
        if (!nextUser || (prev && prev.uid !== nextUser.uid)) {
          cachedGmailAccessToken = null;
          setHasGmailAccess(false);
        }
        return nextUser;
      });
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  async function signInWithGoogle() {
    setAuthError(null);
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Não foi possível concluir o login com o Google.';
      if (!message.includes('popup-closed-by-user')) {
        setAuthError('Não foi possível entrar com sua conta Google. Tente novamente.');
      }
    } finally {
      setSigningIn(false);
    }
  }

  async function authorizeGmailSend(): Promise<string> {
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

    try {
      const result = auth.currentUser
        ? await reauthenticateWithPopup(auth.currentUser, gmailProvider)
        : await signInWithPopup(auth, gmailProvider);

      const credential = GoogleAuthProvider.credentialFromResult(result);
      if (!credential?.accessToken) {
        throw new Error('Não foi possível obter a autorização de envio do Gmail.');
      }

      cachedGmailAccessToken = credential.accessToken;
      setHasGmailAccess(true);
      return cachedGmailAccessToken;
    } catch (error) {
      const message = error instanceof Error ? error.message : '';
      if (message.includes('popup-closed-by-user') || message.includes('cancelled-popup-request')) {
        throw new Error('Autorização do Gmail cancelada. Você ainda pode copiar o link do convite.');
      }
      throw error instanceof Error
        ? error
        : new Error('Não foi possível conectar sua conta do Gmail para enviar o e-mail.');
    }
  }

  function clearGmailAccess() {
    cachedGmailAccessToken = null;
    setHasGmailAccess(false);
  }

  async function signOutUser() {
    cachedGmailAccessToken = null;
    setHasGmailAccess(false);
    await signOut(auth);
  }

  return (
    <AuthContext.Provider
      value={{
        authReady,
        user,
        authError,
        signingIn,
        hasGmailAccess,
        signInWithGoogle,
        authorizeGmailSend,
        clearGmailAccess,
        signOutUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth deve ser utilizado dentro de FirebaseProvider');
  }
  return ctx;
}
