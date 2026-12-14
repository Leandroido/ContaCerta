import { registerSW } from 'virtual:pwa-register';
import { shouldUpdateWindowForBuild } from '@/src/lib/buildUpdatePolicy';
import { getAppBuildId } from '@/src/lib/errorLog';

const APPLIED_BUILD_KEY = 'contacerta_applied_build_id';
const BUILD_CHECK_INTERVAL_MS = 5 * 60 * 1000;
const VISIBILITY_THROTTLE_MS = 60 * 1000;

async function fetchRemoteBuildId(): Promise<string | null> {
  if (typeof fetch === 'undefined') return null;
  try {
    const res = await fetch(`/build-meta.json?ts=${Date.now()}`, {
      cache: 'no-store',
      headers: { 'Cache-Control': 'no-cache' },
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

export function initAppBuildUpdater(): void {
  if (typeof window === 'undefined') return;

  const currentBuildId = getAppBuildId();
  const isDev = Boolean(import.meta.env.DEV) || currentBuildId === 'dev';

  let swRegistration: ServiceWorkerRegistration | undefined;
  let updating = false;
  let lastCheckAt = 0;

  let updateSW: ((reloadPage?: boolean) => Promise<void>) | null = null;

  async function applyNewBuildUpdate(remoteBuildId: string) {
    if (updating) return;
    updating = true;
    try {
      window.sessionStorage.setItem(APPLIED_BUILD_KEY, remoteBuildId);
    } catch {
      // Ignore storage failures
    }

    try {
      if (swRegistration) {
        await swRegistration.update();
      }
      if (updateSW) {
        await updateSW(true);
        return;
      }
    } catch {
      // Fallback to hard reload below
    }
    window.location.reload();
  }

  async function checkForNewBuild(force = false) {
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

  updateSW = registerSW({
    immediate: true,
    onRegisteredSW(_swUrl, registration) {
      swRegistration = registration;
      if (!isDev) {
        void checkForNewBuild(true);
      }
    },
    onNeedRefresh() {
      // Never auto-refresh during dev; in production, confirm a new build exists before updating the window.
      if (isDev) return;
      void checkForNewBuild(true);
    },
  });

  if (!isDev) {
    window.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        void checkForNewBuild(false);
      }
    });
    window.setInterval(() => {
      void checkForNewBuild(true);
    }, BUILD_CHECK_INTERVAL_MS);
  }
}
