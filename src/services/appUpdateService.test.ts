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
});
