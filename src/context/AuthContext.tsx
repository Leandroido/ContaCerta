/**
 * Contexto React de autenticação do ContaCerta.
 * Gerencia a sessão do usuário via Google e a autorização
 * temporária em memória para envio de convites pelo Gmail.
 */
import React, { createContext, useContext, useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  clearCachedGmailAccessToken,
  requestGmailSendAccessToken,
  signInWithGooglePopup,
  signOutFirebaseUser,
  subscribeAuthState,
} from '@/src/services/authService';
import { formatAuthError, normalizeGmailAuthError } from '@/src/utils/authErrorFormatter';

/** Contrato exposto pelo contexto de autenticação para os componentes filhos. */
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

/** Provedor global de autenticação Firebase e autorização temporária de envio via Gmail. */
export function FirebaseProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [hasGmailAccess, setHasGmailAccess] = useState(false);

  useEffect(() => {
    const unsubscribe = subscribeAuthState((nextUser) => {
      setUser((prev) => {
        if (!nextUser || (prev && prev.uid !== nextUser.uid)) {
          clearCachedGmailAccessToken();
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
      await signInWithGooglePopup();
    } catch (error) {
      console.error('Erro ao autenticar com o Google no Firebase:', error);
      const friendlyMessage = formatAuthError(error);
      if (friendlyMessage) {
        setAuthError(friendlyMessage);
      }
    } finally {
      setSigningIn(false);
    }
  }

  async function authorizeGmailSend(): Promise<string> {
    try {
      const token = await requestGmailSendAccessToken();
      setHasGmailAccess(true);
      return token;
    } catch (error) {
      throw normalizeGmailAuthError(error);
    }
  }

  function clearGmailAccess() {
    clearCachedGmailAccessToken();
    setHasGmailAccess(false);
  }

  async function signOutUser() {
    setHasGmailAccess(false);
    await signOutFirebaseUser();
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

/** Hook de acesso ao estado de autenticação e ações do provedor Firebase. */
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth deve ser utilizado dentro de FirebaseProvider');
  }
  return ctx;
}
