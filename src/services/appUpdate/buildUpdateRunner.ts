import {
  SW_ACTIVATION_TIMEOUT_MS,
  VISIBILITY_THROTTLE_MS,
  fetchRemoteBuildId,
  readAppliedBuildId,
  saveAppliedBuildId,
} from '@/src/services/appUpdate/buildMetaClient';
import { setPendingBuildUpdate } from '@/src/services/appUpdate/pendingBuildStore';
import {
  activateWaitingServiceWorker,
  clearStalePrecache,
  waitForInstallingWorker,
} from '@/src/services/appUpdate/serviceWorkerHelpers';
import { shouldUpdateWindowForBuild } from '@/src/utils/buildUpdatePolicy';

export interface BuildUpdaterContext {
  currentBuildId: string;
  isDev: boolean;
  swRegistration?: ServiceWorkerRegistration;
  updating: boolean;
  approvedBuildReload: boolean;
  lastCheckAt: number;
  reloadWindowOnce: () => void;
}

/**
 * Verifica se há nova build publicada respeitando o intervalo de throttling de visibilidade.
 */
export async function checkForNewBuildUpdate(
  ctx: BuildUpdaterContext,
  force = false
): Promise<void> {
  if (ctx.updating) return;
  const now = Date.now();
  if (!force && now - ctx.lastCheckAt < VISIBILITY_THROTTLE_MS) return;
  ctx.lastCheckAt = now;

  const remoteBuildId = await fetchRemoteBuildId();
  const lastAppliedBuildId = readAppliedBuildId();
  const shouldNotify = shouldUpdateWindowForBuild({
    isDev: ctx.isDev,
    currentBuildId: ctx.currentBuildId,
    remoteBuildId,
    lastAppliedBuildId,
  });

  if (shouldNotify && remoteBuildId) {
    setPendingBuildUpdate(remoteBuildId);
  }
}

/**
 * Aplica a atualização aprovada pelo usuário ativando o Service Worker em espera ou recarregando.
 */
export async function applyBuildUpdateFlow(
  ctx: BuildUpdaterContext,
  remoteBuildId: string
): Promise<void> {
  if (ctx.updating) return;
  ctx.updating = true;
  ctx.approvedBuildReload = true;
  saveAppliedBuildId(remoteBuildId);

  try {
    if (ctx.swRegistration) {
      await ctx.swRegistration.update().catch(() => undefined);
      const waiting = await waitForInstallingWorker(ctx.swRegistration, SW_ACTIVATION_TIMEOUT_MS);
      if (waiting && 'serviceWorker' in navigator) {
        await activateWaitingServiceWorker(waiting, SW_ACTIVATION_TIMEOUT_MS, ctx.reloadWindowOnce);
        return;
      }
      await ctx.swRegistration.unregister().catch(() => false);
      await clearStalePrecache();
    }
  } catch {
    // Segue para recarregamento direto caso o fluxo de SW falhe
  }

  ctx.reloadWindowOnce();
}
