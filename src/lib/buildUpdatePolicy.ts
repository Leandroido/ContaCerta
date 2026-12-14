export function shouldUpdateWindowForBuild(params: {
  isDev: boolean;
  currentBuildId: string;
  remoteBuildId: string | null;
  lastAppliedBuildId: string | null;
}): boolean {
  if (params.isDev) return false;
  if (!params.currentBuildId || params.currentBuildId === 'dev') return false;
  if (!params.remoteBuildId || params.remoteBuildId === 'dev') return false;
  if (params.remoteBuildId === params.currentBuildId) return false;
  if (params.lastAppliedBuildId === params.remoteBuildId) return false;
  return true;
}
