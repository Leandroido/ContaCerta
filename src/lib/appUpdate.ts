/**
 * Gerenciador de atualização automática baseada em build publicada (`/build-meta.json`).
 *
 * Garante que a tela do aplicativo/preview seja recarregada **apenas** quando existir
 * uma nova build de produção diferente da build atualmente carregada na janela,
 * evitando recarregamentos indevidos em desenvolvimento ou por eventos isolados do Service Worker.
 */
import { registerSW } from 'virtual:pwa-register';
import {
  canReloadWindowFromServiceWorker,
  shouldUpdateWindowForBuild,
} from '@/src/lib/buildUpdatePolicy';
import { getAppBuildId } from '@/src/lib/errorLog';

const APPLIED_BUILD_KEY = 'contacerta_applied_build_id';
const BUILD_CHECK_INTERVAL_MS = 60 * 1000;
const VISIBILITY_THROTTLE_MS = 15 * 1000;
const SW_ACTIVATION_TIMEOUT_MS = 3500;

let updaterInitialized = false;

/**
 * Busca o identificador da build publicada no servidor ignorando qualquer cache HTTP.
 */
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

/**
 * Aguarda brevemente um Service Worker em instalação concluir para o estado `waiting`,
 * permitindo ativar o novo cache antes de recarregar a página.
 */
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

/**
 * Remove caches de pré-cache antigos do Workbox quando não há novo Service Worker pronto,
 * garantindo que o recarregamento busque o `index.html` mais recente da rede.
 */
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

/**
 * Inicializa o registro do Service Worker e o monitoramento de novas builds.
 */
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

  /**
   * Executa a transição limpa para a nova build confirmada:
   * - Atualiza o Service Worker e ativa o worker em espera (`SKIP_WAITING`);
   * - Aguarda o `controllerchange` (ou estado `activated`) para recarregar já com os novos arquivos em cache;
   * - Se não houver worker aguardando, desregistra o SW antigo e limpa o pré-cache antes de recarregar.
   */
  async function applyNewBuildUpdate(remoteBuildId: string): Promise<void> {
    if (isDev || updating) return;
    updating = true;
    approvedBuildReload = true;

    try {
      window.sessionStorage.setItem(APPLIED_BUILD_KEY, remoteBuildId);
    } catch {
      // Ignora falhas de sessionStorage (ex.: modo privado restrito)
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

        // Sem novo SW em espera: remove SW/cache antigo para não recarregar o HTML antigo em cache.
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
      // Nunca recarrega em desenvolvimento; em produção, só atualiza após confirmar nova build.
      if (isDev) return;
      void checkForNewBuild(true);
    },
    onNeedReload() {
      // Impede recarregamento automático do vite-plugin-pwa sem confirmação prévia de nova build.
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
