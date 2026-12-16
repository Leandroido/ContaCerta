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

export function canReloadWindowFromServiceWorker(params: {
  isDev: boolean;
  approvedBuildReload: boolean;
}): boolean {
  return !params.isDev && params.approvedBuildReload;
}
