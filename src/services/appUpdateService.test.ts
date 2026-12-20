import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  registerSW: vi.fn(),
  getAppBuildId: vi.fn(() => 'build-1'),
  unregisterAllServiceWorkersInDev: vi.fn(() => Promise.resolve()),
  checkForNewBuildUpdate: vi.fn(() => Promise.resolve()),
  applyBuildUpdateFlow: vi.fn(() => Promise.resolve()),
  fetchRemoteBuildId: vi.fn(() => Promise.resolve('build-2')),
  setApplyUpdateHandler: vi.fn(),
  getPendingBuildUpdate: vi.fn(() => 'build-2'),
}));

vi.mock('virtual:pwa-register', () => ({ registerSW: mocks.registerSW }));
vi.mock('@/src/services/errorLogService', () => ({ getAppBuildId: mocks.getAppBuildId }));
vi.mock('@/src/services/appUpdate/serviceWorkerHelpers', () => ({
  unregisterAllServiceWorkersInDev: mocks.unregisterAllServiceWorkersInDev,
}));
vi.mock('@/src/services/appUpdate/buildMetaClient', () => ({
  BUILD_CHECK_INTERVAL_MS: 60_000,
  fetchRemoteBuildId: mocks.fetchRemoteBuildId,
}));
vi.mock('@/src/services/appUpdate/buildUpdateRunner', () => ({
  applyBuildUpdateFlow: mocks.applyBuildUpdateFlow,
  checkForNewBuildUpdate: mocks.checkForNewBuildUpdate,
}));
vi.mock('@/src/services/appUpdate/pendingBuildStore', () => ({
  applyPendingBuildUpdate: vi.fn(),
  dismissPendingBuildUpdate: vi.fn(),
  getPendingBuildUpdate: mocks.getPendingBuildUpdate,
  setApplyUpdateHandler: mocks.setApplyUpdateHandler,
  subscribePendingBuildUpdate: vi.fn(() => vi.fn()),
}));

import { initAppBuildUpdater } from '@/src/services/appUpdateService';

describe('appUpdateService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getAppBuildId.mockReturnValue('dev');
  });

  it('remove service workers quando buildId é dev e ignora segunda inicialização', () => {
    initAppBuildUpdater();
    initAppBuildUpdater();

    expect(mocks.unregisterAllServiceWorkersInDev).toHaveBeenCalledTimes(1);
    expect(mocks.registerSW).not.toHaveBeenCalled();
  });

  it('inicializa em produção, conecta callbacks de SW, eventos de janela e handler de atualização', async () => {
    vi.useFakeTimers();
    vi.resetModules();
    vi.clearAllMocks();
    mocks.getAppBuildId.mockReturnValue('build-1');
    mocks.getPendingBuildUpdate.mockReturnValue('build-2');
    vi.stubEnv('DEV', false);

    let swOptions: {
      onRegisteredSW?: (url: string, reg?: ServiceWorkerRegistration) => void;
      onNeedRefresh?: () => void;
      onNeedReload?: () => void;
    } = {};
    mocks.registerSW.mockImplementation((opts) => {
      swOptions = opts;
    });

    let applyHandler: (() => Promise<void>) | undefined;
    mocks.setApplyUpdateHandler.mockImplementation((fn: () => Promise<void>) => {
      applyHandler = fn;
    });

    const addWindowListener = vi.spyOn(window, 'addEventListener');
    const mod = await import('@/src/services/appUpdateService');
    mod.initAppBuildUpdater();

    expect(mocks.registerSW).toHaveBeenCalledWith(expect.objectContaining({ immediate: true }));
    expect(mocks.checkForNewBuildUpdate).toHaveBeenCalledWith(expect.objectContaining({ currentBuildId: 'build-1' }), true);

    const fakeReg = {} as ServiceWorkerRegistration;
    swOptions.onRegisteredSW?.('/sw.js', fakeReg);
    swOptions.onNeedRefresh?.();
    swOptions.onNeedReload?.();

    await applyHandler?.();
    expect(mocks.applyBuildUpdateFlow).toHaveBeenCalledWith(expect.anything(), 'build-2');

    mocks.getPendingBuildUpdate.mockReturnValue(null as unknown as string);
    mocks.fetchRemoteBuildId.mockResolvedValueOnce('build-3');
    await applyHandler?.();
    expect(mocks.applyBuildUpdateFlow).toHaveBeenCalledWith(expect.anything(), 'build-3');

    mocks.fetchRemoteBuildId.mockResolvedValueOnce(null as unknown as string);
    await applyHandler?.();
    expect(mocks.applyBuildUpdateFlow).toHaveBeenLastCalledWith(expect.anything(), expect.stringMatching(/^manual_/));

    const callsBeforeEvents = mocks.checkForNewBuildUpdate.mock.calls.length;
    const visibilityCb = addWindowListener.mock.calls.find(([ev]) => ev === 'visibilitychange')?.[1] as (() => void) | undefined;
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' });
    visibilityCb?.();
    expect(mocks.checkForNewBuildUpdate).toHaveBeenCalledTimes(callsBeforeEvents);

    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' });
    visibilityCb?.();
    (addWindowListener.mock.calls.find(([ev]) => ev === 'focus')?.[1] as (() => void) | undefined)?.();
    (addWindowListener.mock.calls.find(([ev]) => ev === 'online')?.[1] as (() => void) | undefined)?.();
    vi.advanceTimersByTime(60_000);

    expect(mocks.checkForNewBuildUpdate.mock.calls.length).toBeGreaterThanOrEqual(callsBeforeEvents + 4);
    vi.unstubAllEnvs();
    vi.useRealTimers();
  });
});
