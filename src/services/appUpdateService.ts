import { registerSW } from 'virtual:pwa-register';
import { getAppBuildId } from '@/src/services/errorLogService';
import {
  BUILD_CHECK_INTERVAL_MS,
  fetchRemoteBuildId,
} from '@/src/services/appUpdate/buildMetaClient';
import {
  applyBuildUpdateFlow,
  checkForNewBuildUpdate,
  type BuildUpdaterContext,
} from '@/src/services/appUpdate/buildUpdateRunner';
import {
  applyPendingBuildUpdate,
  dismissPendingBuildUpdate,
  getPendingBuildUpdate,
  setApplyUpdateHandler,
  subscribePendingBuildUpdate,
} from '@/src/services/appUpdate/pendingBuildStore';
import { unregisterAllServiceWorkersInDev } from '@/src/services/appUpdate/serviceWorkerHelpers';
import { canReloadWindowFromServiceWorker } from '@/src/utils/buildUpdatePolicy';

export {
  applyPendingBuildUpdate,
  dismissPendingBuildUpdate,
  getPendingBuildUpdate,
  subscribePendingBuildUpdate,
};

let updaterInitialized = false;

/**
 * Inicializa o monitor de atualizações seguras baseadas em `/build-meta.json` e Service Worker.
 * Nunca recarrega a janela automaticamente durante o uso para preservar edições em formulários.
 */
export function initAppBuildUpdater(): void {
  if (typeof window === 'undefined' || updaterInitialized) return;
  updaterInitialized = true;

  const currentBuildId = getAppBuildId();
  const isDev = Boolean(import.meta.env.DEV) || currentBuildId === 'dev';
  if (isDev) {
    void unregisterAllServiceWorkersInDev();
    return;
  }

  let reloaded = false;
  const ctx: BuildUpdaterContext = {
    currentBuildId,
    isDev,
    updating: false,
    approvedBuildReload: false,
    lastCheckAt: 0,
    reloadWindowOnce: () => {
      if (reloaded) return;
      reloaded = true;
      window.location.reload();
    },
  };

  setApplyUpdateHandler(async () => {
    const targetId = getPendingBuildUpdate() ?? (await fetchRemoteBuildId()) ?? `manual_${Date.now()}`;
    await applyBuildUpdateFlow(ctx, targetId);
  });

  registerSW({
    immediate: true,
    onRegisteredSW(_swUrl, registration) {
      ctx.swRegistration = registration;
      void checkForNewBuildUpdate(ctx, true);
    },
    onNeedRefresh() {
      void checkForNewBuildUpdate(ctx, true);
    },
    onNeedReload() {
      if (canReloadWindowFromServiceWorker({ isDev, approvedBuildReload: ctx.approvedBuildReload })) {
        ctx.reloadWindowOnce();
      }
    },
  });

  void checkForNewBuildUpdate(ctx, true);
  window.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void checkForNewBuildUpdate(ctx, false);
  });
  window.addEventListener('focus', () => void checkForNewBuildUpdate(ctx, false));
  window.addEventListener('online', () => void checkForNewBuildUpdate(ctx, true));
  window.setInterval(() => void checkForNewBuildUpdate(ctx, true), BUILD_CHECK_INTERVAL_MS);
}
