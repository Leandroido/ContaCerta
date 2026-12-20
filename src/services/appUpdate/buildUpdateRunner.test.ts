import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  applyBuildUpdateFlow,
  checkForNewBuildUpdate,
  type BuildUpdaterContext,
} from './buildUpdateRunner';
import {
  dismissPendingBuildUpdate,
  getPendingBuildUpdate,
} from './pendingBuildStore';

describe('buildUpdateRunner', () => {
  beforeEach(() => {
    dismissPendingBuildUpdate();
    window.sessionStorage.clear();
    vi.restoreAllMocks();
  });

  function makeContext(overrides: Partial<BuildUpdaterContext> = {}): BuildUpdaterContext {
    return {
      currentBuildId: 'build-1',
      isDev: false,
      updating: false,
      approvedBuildReload: false,
      lastCheckAt: 0,
      reloadWindowOnce: vi.fn(),
      ...overrides,
    };
  }

  it('notifica build pendente quando o build remoto difere do atual', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        headers: { get: () => 'application/json' },
        json: async () => ({ buildId: 'build-2' }),
      })
    );
    const ctx = makeContext();

    await checkForNewBuildUpdate(ctx, true);

    expect(getPendingBuildUpdate()).toBe('build-2');
    expect(ctx.lastCheckAt).toBeGreaterThan(0);
  });

  it('aplica atualização sem SW registrado salvando buildId e recarregando uma vez', async () => {
    const ctx = makeContext();

    await applyBuildUpdateFlow(ctx, 'build-3');

    expect(ctx.approvedBuildReload).toBe(true);
    expect(ctx.reloadWindowOnce).toHaveBeenCalledTimes(1);
    expect(window.sessionStorage.getItem('contacerta_applied_build_id')).toBe('build-3');
  });

  it('respeita updating e throttling e lida com worker waiting, unregister e falhas de SW', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    await checkForNewBuildUpdate(makeContext({ updating: true }), true);
    await checkForNewBuildUpdate(makeContext({ lastCheckAt: Date.now() }), false);
    expect(fetchMock).not.toHaveBeenCalled();

    const busyCtx = makeContext({ updating: true });
    await applyBuildUpdateFlow(busyCtx, 'build-ignored');
    expect(busyCtx.reloadWindowOnce).not.toHaveBeenCalled();

    const listeners: Record<string, () => void> = {};
    const postMessage = vi.fn(() => {
      Object.assign(waitingWorker, { state: 'activated' });
      listeners.statechange?.();
    });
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
    const waitingCtx = makeContext({
      swRegistration: {
        update: vi.fn().mockRejectedValue(new Error('update fail')),
        waiting: waitingWorker,
        installing: null,
      } as unknown as ServiceWorkerRegistration,
    });
    await applyBuildUpdateFlow(waitingCtx, 'build-4');
    expect(postMessage).toHaveBeenCalledWith({ type: 'SKIP_WAITING' });
    expect(waitingCtx.reloadWindowOnce).toHaveBeenCalledTimes(1);

    const unregister = vi.fn().mockRejectedValue(new Error('unreg fail'));
    vi.stubGlobal('caches', {
      keys: vi.fn().mockResolvedValue([]),
      delete: vi.fn(),
    });
    const noWorkerCtx = makeContext({
      swRegistration: {
        update: vi.fn().mockResolvedValue(undefined),
        unregister,
        waiting: null,
        installing: null,
      } as unknown as ServiceWorkerRegistration,
    });
    await applyBuildUpdateFlow(noWorkerCtx, 'build-5');
    expect(unregister).toHaveBeenCalledTimes(1);
    expect(noWorkerCtx.reloadWindowOnce).toHaveBeenCalledTimes(1);
  });
});
