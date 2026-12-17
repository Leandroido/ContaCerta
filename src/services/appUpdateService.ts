/**
 * Gerenciador de atualização segura baseada em build publicada (`/build-meta.json`).
 * Nunca força recarregamento automático da página durante o uso para evitar perda
 * de dados em formulários; apenas notifica a interface quando há nova versão.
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
let pendingBuildIdState: string | null = null;
let applyUpdateHandler: (() => Promise<void>) | null = null;
const updateListeners = new Set<(buildId: string | null) => void>();

function notifyPendingUpdateListeners(): void {
  for (const listener of updateListeners) {
    try {
      listener(pendingBuildIdState);
    } catch {
      // Ignora erro de listener isolado
    }
  }
}

export function getPendingBuildUpdate(): string | null {
  return pendingBuildIdState;
}

export function subscribePendingBuildUpdate(listener: (buildId: string | null) => void): () => void {
  updateListeners.add(listener);
  return () => {
    updateListeners.delete(listener);
  };
}

export function dismissPendingBuildUpdate(): void {
  pendingBuildIdState = null;
  notifyPendingUpdateListeners();
}

export async function applyPendingBuildUpdate(): Promise<void> {
  if (applyUpdateHandler) {
    await applyUpdateHandler();
  }
}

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

async function unregisterAllServiceWorkersInDev(): Promise<void> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
  try {
    const registrations = await navigator.serviceWorker.getRegistrations();
    await Promise.all(registrations.map((reg) => reg.unregister().catch(() => false)));
    await clearStalePrecache();
  } catch {
    // Ignora falhas ao limpar Service Workers antigos em desenvolvimento
  }
}

export function initAppBuildUpdater(): void {
  if (typeof window === 'undefined' || updaterInitialized) return;
  updaterInitialized = true;

  const currentBuildId = getAppBuildId();
  const isDev = Boolean(import.meta.env.DEV) || currentBuildId === 'dev';

  if (isDev) {
    void unregisterAllServiceWorkersInDev();
    return;
  }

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
    if (updating) return;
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

  applyUpdateHandler = async () => {
    const targetId = pendingBuildIdState ?? (await fetchRemoteBuildId()) ?? `manual_${Date.now()}`;
    await applyNewBuildUpdate(targetId);
  };

  async function checkForNewBuild(force = false): Promise<void> {
    if (updating) return;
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
      if (pendingBuildIdState !== remoteBuildId) {
        pendingBuildIdState = remoteBuildId;
        notifyPendingUpdateListeners();
      }
    }
  }

  registerSW({
    immediate: true,
    onRegisteredSW(_swUrl, registration) {
      swRegistration = registration;
      void checkForNewBuild(true);
    },
    onNeedRefresh() {
      void checkForNewBuild(true);
    },
    onNeedReload() {
      if (canReloadWindowFromServiceWorker({ isDev, approvedBuildReload })) {
        reloadWindowOnce();
      }
    },
  });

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
