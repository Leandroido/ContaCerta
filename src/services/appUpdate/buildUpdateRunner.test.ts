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
});
