/**
 * Tradução de códigos e mensagens de erro do Firebase Auth / Gmail para avisos amigáveis ao usuário.
 */

/**
 * Converte erros de login Google/Firebase em mensagem amigável ou `null` quando cancelado pelo usuário.
 */
export function formatAuthError(error: unknown): string | null {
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

/** Normaliza erros capturados durante a autorização OAuth temporária para envio de convites via Gmail. */
export function normalizeGmailAuthError(error: unknown): Error {
  const message = error instanceof Error ? error.message : '';
  if (message.includes('popup-closed-by-user') || message.includes('cancelled-popup-request')) {
    return new Error('Autorização do Gmail cancelada. Você ainda pode copiar o link do convite.');
  }
  return error instanceof Error
    ? error
    : new Error('Não foi possível conectar sua conta do Gmail para enviar o e-mail.');
}
