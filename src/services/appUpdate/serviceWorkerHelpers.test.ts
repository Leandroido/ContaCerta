import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  activateWaitingServiceWorker,
  clearStalePrecache,
  unregisterAllServiceWorkersInDev,
  waitForInstallingWorker,
} from './serviceWorkerHelpers';

describe('serviceWorkerHelpers', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('limpa caches contendo workbox-precache', async () => {
    const del = vi.fn().mockResolvedValue(true);
    vi.stubGlobal('caches', {
      keys: vi.fn().mockResolvedValue(['workbox-precache-v2', 'other-cache']),
      delete: del,
    });

    await clearStalePrecache();
    expect(del).toHaveBeenCalledTimes(1);
    expect(del).toHaveBeenCalledWith('workbox-precache-v2');
  });

  it('retorna worker waiting imediatamente quando já existe', async () => {
    const waiting = { state: 'installed' } as ServiceWorker;
    const reg = { waiting, installing: null } as unknown as ServiceWorkerRegistration;

    await expect(waitForInstallingWorker(reg, 100)).resolves.toBe(waiting);
  });

  it('remove registros de Service Worker em modo dev', async () => {
    const unregister = vi.fn().mockResolvedValue(true);
    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true,
      value: {
        getRegistrations: vi.fn().mockResolvedValue([{ unregister }]),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      },
    });
    vi.stubGlobal('caches', {
      keys: vi.fn().mockResolvedValue([]),
      delete: vi.fn(),
    });

    await unregisterAllServiceWorkersInDev();
    expect(unregister).toHaveBeenCalledTimes(1);
  });

  it('envia SKIP_WAITING e aciona onActivated ao ativar worker', async () => {
    const listeners: Record<string, () => void> = {};
    const postMessage = vi.fn();
    const waitingWorker = {
      state: 'installed',
      postMessage,
      addEventListener: vi.fn((ev: string, cb: () => void) => {
        listeners[ev] = cb;
      }),
      removeEventListener: vi.fn(),
    } as unknown as ServiceWorker;

    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true,
      value: {
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      },
    });

    const onActivated = vi.fn();
    const promise = activateWaitingServiceWorker(waitingWorker, 500, onActivated);

    Object.assign(waitingWorker, { state: 'activated' });
    listeners.statechange?.();
    await promise;

    expect(postMessage).toHaveBeenCalledWith({ type: 'SKIP_WAITING' });
    expect(onActivated).toHaveBeenCalledTimes(1);
  });
});
