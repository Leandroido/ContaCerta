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

function formatAuthError(error: unknown): string | null {
  if (!error) return null;
  const err = error as { code?: string; message?: string };
  const code = err.code || '';
  const message = err.message || '';

  if (
    code === 'auth/popup-closed-by-user' ||
    code === 'auth/cancelled-popup-request' ||
    message.includes('popup-closed-by-user') ||
    message.includes('cancelled-popup-request')
  ) {
    return null;
  }

  if (code === 'auth/unauthorized-domain' || message.includes('unauthorized-domain')) {
    return 'Domínio não autorizado pelo Firebase. Ao rodar localmente, acesse via "http://localhost:3000" (em vez de 127.0.0.1 ou IP de rede) ou adicione o domínio em Firebase Console > Authentication > Settings > Authorized domains.';
  }

  if (
    code === 'auth/invalid-api-key' ||
    code === 'auth/api-key-not-valid' ||
    message.includes('api-key') ||
    message.includes('invalid-api-key')
  ) {
    return 'Chave de API do Firebase ausente ou inválida. Verifique se o arquivo .env possui a variável VITE_FIREBASE_API_KEY preenchida.';
  }

  if (code === 'auth/operation-not-allowed' || message.includes('operation-not-allowed')) {
    return 'O provedor de login Google não está ativado no Firebase Authentication do seu projeto no Console do Firebase.';
  }

  if (code === 'auth/popup-blocked' || message.includes('popup-blocked')) {
    return 'A janela pop-up de login foi bloqueada pelo navegador. Permita pop-ups para este site e tente novamente.';
  }

  if (code === 'auth/network-request-failed' || message.includes('network-request-failed')) {
    return 'Falha de conexão com os servidores do Google/Firebase. Verifique sua conexão com a internet.';
  }

  if (message.includes('Configuração do Firebase ausente')) {
    return message;
  }

  return `Não foi possível entrar com sua conta Google: ${message || 'Erro inesperado'} ${code ? `(${code})` : ''}`.trim();
}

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

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth deve ser utilizado dentro de FirebaseProvider');
  }
  return ctx;
}
