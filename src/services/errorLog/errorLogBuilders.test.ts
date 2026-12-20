import { describe, expect, it } from 'vitest';
import {
  buildErrorLogEntry,
  getAppBuildId,
  sanitizeLogText,
  shouldDeduplicateFingerprint,
} from './errorLogBuilders';

describe('errorLogBuilders', () => {
  it('sanitiza e trunca textos respeitando limite máximo e tipos variados', () => {
    expect(sanitizeLogText('  abcde  ', 3)).toBe('abc');
    expect(sanitizeLogText(null, 10)).toBe('');
    expect(sanitizeLogText(undefined, 10)).toBe('');
    expect(sanitizeLogText(42, 10)).toBe('42');
  });

  it('constrói entrada extraindo workspaceId do caminho ou aplicando fallbacks padrão', () => {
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

    const fallbackEntry = buildErrorLogEntry(
      {
        source: '' as 'runtime',
        message: '   ',
      },
      { workspaceId: null, uid: null, email: null },
      6000
    );
    expect(fallbackEntry.workspaceId).toBeNull();
    expect(fallbackEntry.source).toBe('runtime');
    expect(fallbackEntry.message).toBe('Erro inesperado no aplicativo');
  });

  it('deduplica fingerprints idênticos dentro da janela de 2s e limpa entradas antigas acima de 100', () => {
    const key = `fp_${Math.random()}`;
    expect(shouldDeduplicateFingerprint(key, 1000)).toBe(false);
    expect(shouldDeduplicateFingerprint(key, 1500)).toBe(true);
    expect(shouldDeduplicateFingerprint(key, 3500)).toBe(false);

    for (let i = 0; i < 105; i += 1) {
      shouldDeduplicateFingerprint(`old_${key}_${i}`, 1);
    }
    expect(shouldDeduplicateFingerprint(`fresh_${key}`, 20_000)).toBe(false);
  });
});
