import { describe, expect, it } from 'vitest';
import {
  buildErrorLogEntry,
  getAppBuildId,
  sanitizeLogText,
  shouldDeduplicateFingerprint,
} from './errorLogBuilders';

describe('errorLogBuilders', () => {
  it('sanitiza e trunca textos respeitando limite máximo', () => {
    expect(sanitizeLogText('  abcde  ', 3)).toBe('abc');
    expect(sanitizeLogText(null, 10)).toBe('');
  });

  it('constrói entrada extraindo workspaceId do caminho quando omitido', () => {
    const entry = buildErrorLogEntry(
      {
        source: 'firestore',
        operation: 'write',
        path: 'workspaces/ws-99/sales/s-1',
        message: '  Erro de escrita  ',
      },
      { workspaceId: 'ws-fallback', uid: 'u-7', email: 'u7@teste.com' },
      5000
    );

    expect(entry.workspaceId).toBe('ws-99');
    expect(entry.ownerId).toBe('u-7');
    expect(entry.message).toBe('Erro de escrita');
    expect(entry.origin).toBe('local');
    expect(entry.buildId).toBe(getAppBuildId());
  });

  it('deduplica fingerprints idênticos dentro da janela de 2s', () => {
    const key = `fp_${Math.random()}`;
    expect(shouldDeduplicateFingerprint(key, 1000)).toBe(false);
    expect(shouldDeduplicateFingerprint(key, 1500)).toBe(true);
    expect(shouldDeduplicateFingerprint(key, 3500)).toBe(false);
  });
});
