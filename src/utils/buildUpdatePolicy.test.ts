import { describe, expect, it } from 'vitest';
import {
  canReloadWindowFromServiceWorker,
  shouldUpdateWindowForBuild,
} from '@/src/utils/buildUpdatePolicy';

describe('buildUpdatePolicy', () => {
  it('bloqueia atualização em desenvolvimento ou com IDs inválidos/iguais', () => {
    expect(
      shouldUpdateWindowForBuild({
        isDev: true,
        currentBuildId: 'b1',
        remoteBuildId: 'b2',
        lastAppliedBuildId: null,
      })
    ).toBe(false);
    expect(
      shouldUpdateWindowForBuild({
        isDev: false,
        currentBuildId: 'dev',
        remoteBuildId: 'b2',
        lastAppliedBuildId: null,
      })
    ).toBe(false);
    expect(
      shouldUpdateWindowForBuild({
        isDev: false,
        currentBuildId: 'b1',
        remoteBuildId: '  ',
        lastAppliedBuildId: null,
      })
    ).toBe(false);
    expect(
      shouldUpdateWindowForBuild({
        isDev: false,
        currentBuildId: 'b1',
        remoteBuildId: 'b1',
        lastAppliedBuildId: null,
      })
    ).toBe(false);
    expect(
      shouldUpdateWindowForBuild({
        isDev: false,
        currentBuildId: 'b1',
        remoteBuildId: 'b2',
        lastAppliedBuildId: 'b2',
      })
    ).toBe(false);
  });

  it('permite atualização quando há build remota diferente e ainda não aplicada', () => {
    expect(
      shouldUpdateWindowForBuild({
        isDev: false,
        currentBuildId: 'b1',
        remoteBuildId: 'b2',
        lastAppliedBuildId: 'b1',
      })
    ).toBe(true);
  });

  it('permite recarregar pelo SW apenas fora de dev e com aprovação explícita', () => {
    expect(canReloadWindowFromServiceWorker({ isDev: false, approvedBuildReload: true })).toBe(true);
    expect(canReloadWindowFromServiceWorker({ isDev: true, approvedBuildReload: true })).toBe(false);
    expect(canReloadWindowFromServiceWorker({ isDev: false, approvedBuildReload: false })).toBe(false);
  });
});
