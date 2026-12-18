/**
 * Limpa caches de precache do Workbox que tenham ficado obsoletos.
 */
export async function clearStalePrecache(): Promise<void> {
  if (typeof caches === 'undefined') return;
  try {
    const keys = await caches.keys();
    await Promise.all(
      keys.filter((key) => key.includes('workbox-precache')).map((key) => caches.delete(key))
    );
  } catch {
    // Ignora falhas de acesso à Cache API
  }
}

/**
 * Remove Service Workers registrados durante execução em modo de desenvolvimento.
 */
export async function unregisterAllServiceWorkersInDev(): Promise<void> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
  try {
    const registrations = await navigator.serviceWorker.getRegistrations();
    await Promise.all(registrations.map((reg) => reg.unregister().catch(() => false)));
    await clearStalePrecache();
  } catch {
    // Ignora falhas ao limpar Service Workers antigos em desenvolvimento
  }
}

/**
 * Aguarda o worker em instalação concluir para retornar o worker em espera (`waiting`).
 */
export async function waitForInstallingWorker(
  registration: ServiceWorkerRegistration,
  timeoutMs: number
): Promise<ServiceWorker | null> {
  if (registration.waiting) return registration.waiting;
  const installing = registration.installing;
  if (!installing) return null;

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

    const timer = window.setTimeout(() => finish(registration.waiting ?? null), timeoutMs);
    installing.addEventListener('statechange', handleStateChange);
  });
}

/**
 * Envia `SKIP_WAITING` ao worker aguardando ativação e aciona o callback ao assumir o controle.
 */
export function activateWaitingServiceWorker(
  waitingWorker: ServiceWorker,
  timeoutMs: number,
  onActivated: () => void
): Promise<void> {
  return new Promise<void>((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      window.clearTimeout(timer);
      navigator.serviceWorker.removeEventListener('controllerchange', handleActivated);
      waitingWorker.removeEventListener('statechange', handleStateChange);
      resolve();
    };
    const handleActivated = () => {
      finish();
      onActivated();
    };
    const handleStateChange = () => {
      if (waitingWorker.state === 'activated') handleActivated();
    };
    const timer = window.setTimeout(handleActivated, timeoutMs);

    navigator.serviceWorker.addEventListener('controllerchange', handleActivated);
    waitingWorker.addEventListener('statechange', handleStateChange);
    waitingWorker.postMessage({ type: 'SKIP_WAITING' });
  });
}
