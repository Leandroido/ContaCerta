import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';

const exportMocks = vi.hoisted(() => ({
  triggerBlobDownload: vi.fn(),
  buildWorkspaceCsvBackup: vi.fn(() => 'section,id\nworkspace,ws-1'),
  buildWorkspaceSqlBackup: vi.fn(() => 'SELECT 1;'),
  buildWorkspaceSlug: vi.fn(() => 'padaria'),
  parseWorkspaceCsvBackup: vi.fn(),
}));

vi.mock('@/src/services/reportExportService', () => ({
  triggerBlobDownload: exportMocks.triggerBlobDownload,
}));

vi.mock('@/src/utils/databaseBackup', () => ({
  buildWorkspaceCsvBackup: exportMocks.buildWorkspaceCsvBackup,
  buildWorkspaceSqlBackup: exportMocks.buildWorkspaceSqlBackup,
  buildWorkspaceSlug: exportMocks.buildWorkspaceSlug,
}));

vi.mock('@/src/utils/databaseRestore', () => ({
  parseWorkspaceCsvBackup: exportMocks.parseWorkspaceCsvBackup,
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

  it('processa arquivo CSV e confirma importação atualizando o feedback', async () => {
    const parsedMock = {
      summary: { totalEntities: 2 },
      warnings: [],
    };
    exportMocks.parseWorkspaceCsvBackup.mockReturnValue(parsedMock);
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

    expect(result.current.parsedBackup).toEqual(parsedMock);

    await act(async () => {
      await result.current.handleConfirmImportBackup();
    });

    expect(onImportWorkspaceBackup).toHaveBeenCalledWith(parsedMock, 'skip_existing');
    expect(result.current.importSummaryResult?.importedCount).toBe(2);
    expect(result.current.backupFeedback?.text).toContain('2 criados');
  });
});
