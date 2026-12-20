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

  it('copia relatório de logs e exibe feedback quando clipboard ou limpeza em nuvem falham', async () => {
    const writeText = vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error('blocked'));
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });

    const onClearCloudErrorLogs = vi.fn().mockRejectedValueOnce(new Error('Falha na nuvem'));
    const { result } = renderHook(() =>
      useSettingsErrorLogs({
        activeWorkspace: { id: 'ws-1', name: 'Loja', ownerId: 'u-1', createdAtMs: 1, updatedAtMs: 1 },
        canManageCloudLogs: true,
        cloudErrorLogs: [],
        onClearCloudErrorLogs,
      })
    );

    await act(async () => {
      await result.current.handleCopyErrorLogs();
    });
    expect(result.current.copiedErrorLog).toBe(true);

    await act(async () => {
      await result.current.handleCopyErrorLogs();
    });
    expect(result.current.errorLogFeedback).toContain('bloqueou a cópia');

    await act(async () => {
      await result.current.handleClearErrorLogs();
    });
    expect(result.current.errorLogFeedback).toBe('Falha na nuvem');
    expect(result.current.clearingErrorLogs).toBe(false);
  });
});
