import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';

const exportMocks = vi.hoisted(() => ({
  triggerBlobDownload: vi.fn(),
  buildWorkspaceCsvBackup: vi.fn(() => 'section,id\nworkspace,ws-1'),
  buildWorkspaceJsonBackup: vi.fn(() => '{"format":"contacerta-backup"}'),
  buildWorkspaceSqlBackup: vi.fn(() => 'SELECT 1;'),
  buildWorkspaceSlug: vi.fn(() => 'padaria'),
  parseWorkspaceBackup: vi.fn(),
}));

vi.mock('@/src/services/reportExportService', () => ({
  triggerBlobDownload: exportMocks.triggerBlobDownload,
}));

vi.mock('@/src/utils/databaseBackup', () => ({
  buildWorkspaceCsvBackup: exportMocks.buildWorkspaceCsvBackup,
  buildWorkspaceJsonBackup: exportMocks.buildWorkspaceJsonBackup,
  buildWorkspaceSqlBackup: exportMocks.buildWorkspaceSqlBackup,
  buildWorkspaceSlug: exportMocks.buildWorkspaceSlug,
}));

vi.mock('@/src/utils/databaseRestore', () => ({
  parseWorkspaceBackup: exportMocks.parseWorkspaceBackup,
}));

import { useSettingsBackup } from './useSettingsBackup';
import type { UseSettingsBackupOptions } from '@/src/types/settingsMaintenance';

function makeOptions(overrides: Partial<UseSettingsBackupOptions> = {}): UseSettingsBackupOptions {
  return {
    activeWorkspace: {
      id: 'ws-1',
      name: 'Padaria Central',
      ownerId: 'u-1',
      createdAtMs: 1,
      updatedAtMs: 1,
    },
    products: [],
    categories: [],
    customUnits: [],
    paymentMethods: [],
    ingredients: [],
    ingredientPriceHistory: [],
    recipeItems: [],
    kitItems: [],
    customers: [],
    sales: [],
    saleItems: [],
    payments: [],
    ...overrides,
  };
}

describe('useSettingsBackup', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('gera backup CSV carregando histórico de ingredientes quando disponível', async () => {
    const onLoadIngredientPriceHistory = vi.fn().mockResolvedValue(undefined);
    const { result } = renderHook(() =>
      useSettingsBackup(makeOptions({ onLoadIngredientPriceHistory }))
    );

    await act(async () => {
      await result.current.handleExportDatabaseCsv();
    });

    expect(onLoadIngredientPriceHistory).toHaveBeenCalledTimes(1);
    expect(exportMocks.triggerBlobDownload).toHaveBeenCalledTimes(1);
    expect(result.current.backupFeedback?.type).toBe('success');
  });

  it('gera backup JSON carregando histórico e tolerando falha no carregamento', async () => {
    const onLoadIngredientPriceHistory = vi.fn().mockResolvedValue(undefined);
    const { result } = renderHook(() =>
      useSettingsBackup(makeOptions({ onLoadIngredientPriceHistory }))
    );

    await act(async () => {
      await result.current.handleExportDatabaseJson();
    });

    expect(onLoadIngredientPriceHistory).toHaveBeenCalledTimes(1);
    expect(exportMocks.buildWorkspaceJsonBackup).toHaveBeenCalledTimes(1);
    expect(exportMocks.triggerBlobDownload).toHaveBeenCalledTimes(1);
    const [blob, filename] = exportMocks.triggerBlobDownload.mock.calls[0] as [Blob, string];
    expect(blob.type).toContain('application/json');
    expect(filename).toMatch(/^backup-padaria-\d{4}-\d{2}-\d{2}\.json$/);
    expect(result.current.backupFeedback).toEqual({
      type: 'success',
      text: 'Backup JSON gerado com sucesso.',
    });

    onLoadIngredientPriceHistory.mockRejectedValueOnce(new Error('timeout'));
    await act(async () => {
      await result.current.handleExportDatabaseJson();
    });

    expect(exportMocks.triggerBlobDownload).toHaveBeenCalledTimes(2);
    expect(result.current.backupFeedback?.type).toBe('success');
  });

  it('processa arquivo CSV e confirma importação atualizando o feedback', async () => {
    const parsedMock = {
      summary: { totalEntities: 2 },
      warnings: [],
    };
    exportMocks.parseWorkspaceBackup.mockReturnValue(parsedMock);
    const onImportWorkspaceBackup = vi.fn().mockResolvedValue({
      importedCount: 2,
      updatedCount: 0,
      skippedCount: 0,
    });

    const { result } = renderHook(() =>
      useSettingsBackup(makeOptions({ onImportWorkspaceBackup }))
    );

    const fakeFile = {
      name: 'backup.csv',
      text: vi.fn().mockResolvedValue('csv-content'),
    } as unknown as File;

    await act(async () => {
      await result.current.handleBackupFileSelect({
        target: { files: [fakeFile] },
      } as unknown as React.ChangeEvent<HTMLInputElement>);
    });

    expect(exportMocks.parseWorkspaceBackup).toHaveBeenCalledWith('csv-content', 'backup.csv');
    expect(result.current.parsedBackup).toEqual(parsedMock);

    await act(async () => {
      await result.current.handleConfirmImportBackup();
    });

    expect(onImportWorkspaceBackup).toHaveBeenCalledWith(parsedMock, 'skip_existing');
    expect(result.current.importSummaryResult?.importedCount).toBe(2);
    expect(result.current.backupFeedback?.text).toContain('2 criados');
  });

  it('exporta SQL, prossegue no CSV se histórico falhar e reporta erros de arquivo vazio ou importação', async () => {
    const onLoadIngredientPriceHistory = vi.fn().mockRejectedValue(new Error('timeout'));
    const onImportWorkspaceBackup = vi.fn().mockRejectedValue(new Error('Permissão negada'));
    const { result } = renderHook(() =>
      useSettingsBackup(makeOptions({ onLoadIngredientPriceHistory, onImportWorkspaceBackup }))
    );

    await act(async () => {
      await result.current.handleExportDatabaseCsv();
    });
    expect(exportMocks.triggerBlobDownload).toHaveBeenCalledTimes(1);
    expect(result.current.backupFeedback?.type).toBe('success');

    await act(async () => {
      await result.current.handleExportDatabaseSql();
    });
    expect(exportMocks.triggerBlobDownload).toHaveBeenCalledTimes(2);
    expect(result.current.backupFeedback?.text).toContain('SQL');

    exportMocks.parseWorkspaceBackup.mockReturnValueOnce({
      summary: { totalEntities: 0 },
      warnings: [],
    });
    const emptyFile = {
      name: 'empty.json',
      text: vi.fn().mockResolvedValue('{}'),
    } as unknown as File;
    await act(async () => {
      await result.current.handleBackupFileSelect({
        target: { files: [emptyFile] },
      } as unknown as React.ChangeEvent<HTMLInputElement>);
    });
    expect(result.current.parsedBackup).toBeNull();
    expect(result.current.backupParseError).toContain('Nenhum registro válido');

    const validParsed = { summary: { totalEntities: 1 }, warnings: [] };
    exportMocks.parseWorkspaceBackup.mockReturnValueOnce(validParsed);
    const okFile = {
      name: 'ok.csv',
      text: vi.fn().mockResolvedValue('ok'),
    } as unknown as File;
    await act(async () => {
      await result.current.handleBackupFileSelect({
        target: { files: [okFile] },
      } as unknown as React.ChangeEvent<HTMLInputElement>);
    });
    await act(async () => {
      await result.current.handleConfirmImportBackup();
    });
    expect(result.current.backupParseError).toBe('Permissão negada');
    expect(result.current.importingBackup).toBe(false);
  });
});
