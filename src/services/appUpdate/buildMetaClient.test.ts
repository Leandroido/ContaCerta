import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  APPLIED_BUILD_KEY,
  fetchRemoteBuildId,
  readAppliedBuildId,
  saveAppliedBuildId,
} from './buildMetaClient';

describe('buildMetaClient', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    window.sessionStorage.clear();
  });

  it('salva e lê o buildId aplicado no sessionStorage', () => {
    saveAppliedBuildId('build-123');
    expect(window.sessionStorage.getItem(APPLIED_BUILD_KEY)).toBe('build-123');
    expect(readAppliedBuildId()).toBe('build-123');
  });

  it('retorna buildId quando /build-meta.json responde JSON válido', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        headers: { get: () => 'application/json' },
        json: async () => ({ buildId: ' 2026.03.10 ' }),
      })
    );

    await expect(fetchRemoteBuildId()).resolves.toBe('2026.03.10');
  });

  it('retorna null quando a resposta não é JSON ou falha', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        headers: { get: () => 'text/html' },
        json: async () => ({ buildId: 'ignored' }),
      })
    );
    await expect(fetchRemoteBuildId()).resolves.toBeNull();

    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    await expect(fetchRemoteBuildId()).resolves.toBeNull();
  });
});
