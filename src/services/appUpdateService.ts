/**
 * Gerenciador de atualização automática baseada em build publicada (`/build-meta.json`).
 */
import { registerSW } from 'virtual:pwa-register';
import { getAppBuildId } from '@/src/services/errorLogService';
import {
  canReloadWindowFromServiceWorker,
  shouldUpdateWindowForBuild,
} from '@/src/utils/buildUpdatePolicy';

const APPLIED_BUILD_KEY = 'contacerta_applied_build_id';
const BUILD_CHECK_INTERVAL_MS = 60 * 1000;
const VISIBILITY_THROTTLE_MS = 15 * 1000;
const SW_ACTIVATION_TIMEOUT_MS = 3500;

let updaterInitialized = false;

async function fetchRemoteBuildId(): Promise<string | null> {
  if (typeof fetch === 'undefined') return null;
  try {
    const res = await fetch(`/build-meta.json?ts=${Date.now()}`, {
      cache: 'no-store',
      headers: {
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        Pragma: 'no-cache',
      },
    });
    if (!res.ok) return null;
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json') && !contentType.includes('text/plain')) {
      return null;
    }
    const data = (await res.json()) as { buildId?: unknown };
    return typeof data?.buildId === 'string' && data.buildId.trim() ? data.buildId.trim() : null;
  } catch {
    return null;
  }
}

async function waitForInstallingWorker(
  registration: ServiceWorkerRegistration,
  timeoutMs: number
): Promise<ServiceWorker | null> {
  if (registration.waiting) {
    return registration.waiting;
  }

  const installing = registration.installing;
  if (!installing) {
    return null;
  }

  return new Promise((resolve) => {
    let settled = false;
    const finish = (worker: ServiceWorker | null) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      installing.removeEventListener('statechange', handleStateChange);
      resolve(worker);
    };

    const handleStateChange = () => {
      if (installing.state === 'installed') {
        finish(registration.waiting ?? installing);
      } else if (installing.state === 'redundant' || installing.state === 'activated') {
        finish(registration.waiting ?? null);
      }
    };

    const timer = window.setTimeout(() => {
      finish(registration.waiting ?? null);
    }, timeoutMs);

    installing.addEventListener('statechange', handleStateChange);
  });
}

async function clearStalePrecache(): Promise<void> {
  if (typeof caches === 'undefined') return;
  try {
    const keys = await caches.keys();
    await Promise.all(
      keys
        .filter((key) => key.includes('workbox-precache'))
        .map((key) => caches.delete(key))
    );
  } catch {
    // Ignora falhas de acesso à Cache API
  }
}

export function initAppBuildUpdater(): void {
  if (typeof window === 'undefined' || updaterInitialized) return;
  updaterInitialized = true;

  const currentBuildId = getAppBuildId();
  const isDev = Boolean(import.meta.env.DEV) || currentBuildId === 'dev';

  let swRegistration: ServiceWorkerRegistration | undefined;
  let updating = false;
  let approvedBuildReload = false;
  let reloaded = false;
  let lastCheckAt = 0;

  function reloadWindowOnce(): void {
    if (reloaded) return;
    reloaded = true;
    window.location.reload();
  }

  async function applyNewBuildUpdate(remoteBuildId: string): Promise<void> {
    if (isDev || updating) return;
    updating = true;
    approvedBuildReload = true;

    try {
      window.sessionStorage.setItem(APPLIED_BUILD_KEY, remoteBuildId);
    } catch {
      // Ignora falhas de sessionStorage
    }

    try {
      if (swRegistration) {
        await swRegistration.update().catch(() => undefined);
        const waitingWorker = await waitForInstallingWorker(
          swRegistration,
          SW_ACTIVATION_TIMEOUT_MS
        );

        if (waitingWorker && 'serviceWorker' in navigator) {
          await new Promise<void>((resolve) => {
            let done = false;
            const finish = () => {
              if (done) return;
              done = true;
              window.clearTimeout(timer);
              navigator.serviceWorker.removeEventListener('controllerchange', onActivated);
              waitingWorker.removeEventListener('statechange', onStateChange);
              resolve();
            };
            const onActivated = () => {
              finish();
              reloadWindowOnce();
            };
            const onStateChange = () => {
              if (waitingWorker.state === 'activated') {
                onActivated();
              }
            };
            const timer = window.setTimeout(() => {
              onActivated();
            }, SW_ACTIVATION_TIMEOUT_MS);

            navigator.serviceWorker.addEventListener('controllerchange', onActivated);
            waitingWorker.addEventListener('statechange', onStateChange);
            waitingWorker.postMessage({ type: 'SKIP_WAITING' });
          });
          return;
        }

        await swRegistration.unregister().catch(() => false);
        await clearStalePrecache();
      }
    } catch {
      // Segue para o recarregamento direto abaixo
    }

    reloadWindowOnce();
  }

  async function checkForNewBuild(force = false): Promise<void> {
    if (isDev || updating) return;
    const now = Date.now();
    if (!force && now - lastCheckAt < VISIBILITY_THROTTLE_MS) return;
    lastCheckAt = now;

    const remoteBuildId = await fetchRemoteBuildId();
    let lastAppliedBuildId: string | null = null;
    try {
      lastAppliedBuildId = window.sessionStorage.getItem(APPLIED_BUILD_KEY);
    } catch {
      lastAppliedBuildId = null;
    }

    if (
      shouldUpdateWindowForBuild({
        isDev,
        currentBuildId,
        remoteBuildId,
        lastAppliedBuildId,
      }) &&
      remoteBuildId
    ) {
      await applyNewBuildUpdate(remoteBuildId);
    }
  }

  registerSW({
    immediate: true,
    onRegisteredSW(_swUrl, registration) {
      swRegistration = registration;
      if (!isDev) {
        void checkForNewBuild(true);
      }
    },
    onNeedRefresh() {
      if (isDev) return;
      void checkForNewBuild(true);
    },
    onNeedReload() {
      if (canReloadWindowFromServiceWorker({ isDev, approvedBuildReload })) {
        reloadWindowOnce();
      }
    },
  });

  if (!isDev) {
    void checkForNewBuild(true);

    window.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        void checkForNewBuild(false);
      }
    });
    window.addEventListener('focus', () => {
      void checkForNewBuild(false);
    });
    window.addEventListener('online', () => {
      void checkForNewBuild(true);
    });
    window.setInterval(() => {
      void checkForNewBuild(true);
    }, BUILD_CHECK_INTERVAL_MS);
  }
}
