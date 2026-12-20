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

  it('trata ausência ou erro de caches e falhas ao remover Service Workers em dev', async () => {
    vi.stubGlobal('caches', undefined);
    await expect(clearStalePrecache()).resolves.toBeUndefined();

    vi.stubGlobal('caches', {
      keys: vi.fn().mockRejectedValue(new Error('cache blocked')),
      delete: vi.fn(),
    });
    await expect(clearStalePrecache()).resolves.toBeUndefined();

    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true,
      value: {
        getRegistrations: vi.fn().mockResolvedValue([{ unregister: vi.fn().mockRejectedValue(new Error('fail')) }]),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      },
    });
    await expect(unregisterAllServiceWorkersInDev()).resolves.toBeUndefined();

    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true,
      value: {
        getRegistrations: vi.fn().mockRejectedValue(new Error('sw blocked')),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      },
    });
    await expect(unregisterAllServiceWorkersInDev()).resolves.toBeUndefined();
  });

  it('aguarda worker em instalação até installed, redundant, ausente ou timeout', async () => {
    vi.useFakeTimers();
    const emptyReg = { waiting: null, installing: null } as unknown as ServiceWorkerRegistration;
    await expect(waitForInstallingWorker(emptyReg, 50)).resolves.toBeNull();

    let stateListener: (() => void) | undefined;
    const installingInstalled = {
      state: 'installing',
      addEventListener: vi.fn((_ev: string, cb: () => void) => {
        stateListener = cb;
      }),
      removeEventListener: vi.fn(),
    } as unknown as ServiceWorker;
    const regInstalled = { waiting: null, installing: installingInstalled } as unknown as ServiceWorkerRegistration;
    const installedPromise = waitForInstallingWorker(regInstalled, 500);
    Object.assign(installingInstalled, { state: 'installed' });
    stateListener?.();
    await expect(installedPromise).resolves.toBe(installingInstalled);

    let redundantListener: (() => void) | undefined;
    const installingRedundant = {
      state: 'installing',
      addEventListener: vi.fn((_ev: string, cb: () => void) => {
        redundantListener = cb;
      }),
      removeEventListener: vi.fn(),
    } as unknown as ServiceWorker;
    const regRedundant = { waiting: null, installing: installingRedundant } as unknown as ServiceWorkerRegistration;
    const redundantPromise = waitForInstallingWorker(regRedundant, 500);
    Object.assign(installingRedundant, { state: 'redundant' });
    redundantListener?.();
    await expect(redundantPromise).resolves.toBeNull();

    const installingTimeout = {
      state: 'installing',
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    } as unknown as ServiceWorker;
    const regTimeout = { waiting: null, installing: installingTimeout } as unknown as ServiceWorkerRegistration;
    const timeoutPromise = waitForInstallingWorker(regTimeout, 100);
    vi.advanceTimersByTime(100);
    await expect(timeoutPromise).resolves.toBeNull();
    vi.useRealTimers();
  });
});
