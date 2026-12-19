import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  appendLocalErrorLog,
  clearLocalErrorLogs,
  readLocalErrorLogs,
  subscribeLocalErrorLogs,
} from './localErrorStorage';
import type { AppErrorLogEntry } from '@/src/types/ledger';

function makeLog(id: string, createdAtMs: number): AppErrorLogEntry {
  return {
    id,
    workspaceId: 'ws-1',
    ownerId: 'u-1',
    userEmail: 'dev@teste.com',
    source: 'runtime',
    operation: 'op',
    path: '/sales',
    message: `msg ${id}`,
    details: '',
    buildId: 'dev',
    createdAtMs,
    origin: 'local',
  };
}

describe('localErrorStorage', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('grava, ordena por data decrescente, notifica inscritos e limpa logs', () => {
    const listener = vi.fn();
    const unsub = subscribeLocalErrorLogs(listener);

    appendLocalErrorLog(makeLog('e-1', 1000));
    appendLocalErrorLog(makeLog('e-2', 2000));

    const logs = readLocalErrorLogs();
    expect(logs.map((l) => l.id)).toEqual(['e-2', 'e-1']);
    expect(listener).toHaveBeenCalledTimes(2);

    clearLocalErrorLogs();
    expect(readLocalErrorLogs()).toEqual([]);
    expect(listener).toHaveBeenCalledTimes(3);
    unsub();
  });
});
