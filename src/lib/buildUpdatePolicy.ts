/**
 * Política pura para decidir se a janela do aplicativo/preview deve ser recarregada.
 *
 * A atualização automática só é autorizada quando:
 * 1. Não está executando em ambiente de desenvolvimento (`isDev === false`);
 * 2. A build atual em memória é válida e diferente de `'dev'`;
 * 3. A build publicada remotamente em `/build-meta.json` é válida e diferente de `'dev'`;
 * 4. O identificador da build remota difere do identificador da build atual;
 * 5. Essa mesma build remota ainda não foi aplicada nesta sessão (evita loops de recarregamento).
 */
export function shouldUpdateWindowForBuild(params: {
  isDev: boolean;
  currentBuildId: string;
  remoteBuildId: string | null;
  lastAppliedBuildId: string | null;
}): boolean {
  if (params.isDev) return false;

  const currentBuildId = params.currentBuildId.trim();
  const remoteBuildId = params.remoteBuildId?.trim() ?? '';
  const lastAppliedBuildId = params.lastAppliedBuildId?.trim() ?? '';

  if (!currentBuildId || currentBuildId === 'dev') return false;
  if (!remoteBuildId || remoteBuildId === 'dev') return false;
  if (remoteBuildId === currentBuildId) return false;
  if (lastAppliedBuildId === remoteBuildId) return false;

  return true;
}

/**
 * Decide se um evento `onNeedReload` disparado pelo Service Worker pode recarregar a página.
 * Bloqueia recarregamentos espontâneos em desenvolvimento ou quando nenhuma nova build foi confirmada.
 */
export function canReloadWindowFromServiceWorker(params: {
  isDev: boolean;
  approvedBuildReload: boolean;
}): boolean {
  return !params.isDev && params.approvedBuildReload;
}
