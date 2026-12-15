/**
 * Contexto React de autenticação do ContaCerta.
 * Gerencia a sessão do usuário via Google (Firebase Auth) e a autorização
 * temporária em memória para envio de convites pelo Gmail.
 */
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

// Cache exclusivo em memória para o token OAuth do Gmail (nunca persistido em localStorage/sessionStorage por segurança).
let cachedGmailAccessToken: string | null = null;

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

/**
 * Provedor raiz de autenticação que observa mudanças de sessão no Firebase Auth
 * e disponibiliza ações de login, logout e autorização sob demanda do Gmail.
 */
export function FirebaseProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [hasGmailAccess, setHasGmailAccess] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser((prev) => {
        // Limpa o token do Gmail em memória caso o usuário faça logout ou troque de conta.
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

  /** Inicia o login com conta Google via popup do Firebase Auth. */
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

  /**
   * Solicita autorização explícita do usuário para envio de e-mail via Gmail API.
   * O token obtido permanece apenas em memória durante a sessão atual.
   */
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

  /** Revoga o token em memória do Gmail caso expire ou falhe no envio. */
  function clearGmailAccess() {
    cachedGmailAccessToken = null;
    setHasGmailAccess(false);
  }

  /** Encerra a sessão no Firebase Auth e limpa credenciais temporárias em memória. */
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

/** Hook utilitário para acessar o contexto de autenticação dentro do `FirebaseProvider`. */
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth deve ser utilizado dentro de FirebaseProvider');
  }
  return ctx;
}
