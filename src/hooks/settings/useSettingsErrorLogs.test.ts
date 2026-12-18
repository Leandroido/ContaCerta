import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';

const logMocks = vi.hoisted(() => ({
  readLocalErrorLogs: vi.fn(),
  subscribeLocalErrorLogs: vi.fn(() => () => {}),
  mergeErrorLogs: vi.fn(),
  formatErrorLogReport: vi.fn(() => 'RELATORIO'),
  clearLocalErrorLogs: vi.fn(),
  getAppBuildId: vi.fn(() => 'build-10'),
}));

vi.mock('@/src/services/errorLogService', () => logMocks);

import { useSettingsErrorLogs } from './useSettingsErrorLogs';
import type { AppErrorLogEntry } from '@/src/types/ledger';

const sampleLogs: AppErrorLogEntry[] = [
  {
    id: 'err-1',
    workspaceId: 'ws-1',
    ownerId: 'u-1',
    origin: 'local',
    source: 'firestore',
    message: 'Permissão negada ao gravar',
    path: 'workspaces/ws-1/sales',
    operation: 'create',
    userEmail: 'admin@teste.com',
    details: 'code=permission-denied',
    createdAtMs: 2000,
    buildId: 'build-10',
  },
  {
    id: 'err-2',
    workspaceId: 'ws-1',
    ownerId: 'u-1',
    origin: 'local',
    source: 'runtime',
    message: 'Erro de renderização',
    path: '/sales',
    operation: 'render',
    userEmail: 'user@teste.com',
    details: 'stack',
    createdAtMs: 1000,
    buildId: 'build-10',
  },
];

describe('useSettingsErrorLogs', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    logMocks.readLocalErrorLogs.mockReturnValue(sampleLogs);
    logMocks.mergeErrorLogs.mockImplementation((_cloud: AppErrorLogEntry[], local: AppErrorLogEntry[]) => local);
  });

  it('filtra logs por origem e termo de busca', () => {
    const { result } = renderHook(() =>
      useSettingsErrorLogs({
        activeWorkspace: { id: 'ws-1', name: 'Loja', ownerId: 'u-1', createdAtMs: 1, updatedAtMs: 1 },
        canManageCloudLogs: true,
        cloudErrorLogs: [],
      })
    );

    expect(result.current.filteredErrorLogs).toHaveLength(2);

    act(() => {
      result.current.setErrorSourceFilter('firestore');
      result.current.setErrorSearch('permissão');
    });

    expect(result.current.filteredErrorLogs).toHaveLength(1);
    expect(result.current.filteredErrorLogs[0].id).toBe('err-1');
  });

  it('limpa logs locais e em nuvem quando autorizado', async () => {
    const onClearCloudErrorLogs = vi.fn().mockResolvedValue(undefined);
    const { result } = renderHook(() =>
      useSettingsErrorLogs({
        activeWorkspace: { id: 'ws-1', name: 'Loja', ownerId: 'u-1', createdAtMs: 1, updatedAtMs: 1 },
        canManageCloudLogs: true,
        cloudErrorLogs: [],
        onClearCloudErrorLogs,
      })
    );

    await act(async () => {
      await result.current.handleClearErrorLogs();
    });

    expect(logMocks.clearLocalErrorLogs).toHaveBeenCalledTimes(1);
    expect(onClearCloudErrorLogs).toHaveBeenCalledTimes(1);
    expect(result.current.errorLogFeedback).toBe('Histórico de erros limpo.');
  });
});
