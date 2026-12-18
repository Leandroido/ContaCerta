import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/src/hooks/useSettingsCatalogs', () => ({
  useSettingsCatalogs: () => ({ catalogTab: 'categories', setCatalogTab: vi.fn() }),
}));
vi.mock('@/src/hooks/useSettingsMaintenance', () => ({
  useSettingsMaintenance: () => ({ backupFeedback: null }),
}));
vi.mock('@/src/hooks/settings/useSettingsPersistence', () => ({
  useSettingsPersistence: vi.fn(),
}));
vi.mock('@/src/services/logoService', () => ({
  resizeLogoFileToDataUrl: vi.fn(async () => ''),
}));

import { useSettingsManager } from '@/src/hooks/useSettingsManager';

describe('useSettingsManager', () => {
  it('compõe permissões, empresas, cadastros e manutenção', () => {
    const { result } = renderHook(() =>
      useSettingsManager({
        isMaster: false,
        activeWorkspace: null,
        activeRole: 'admin',
        products: [], categories: [], customUnits: [], paymentMethods: [],
        ingredients: [], ingredientPriceHistory: [], recipeItems: [], kitItems: [],
        customers: [], sales: [], saleItems: [], payments: [], cloudErrorLogs: [],
        onUpdateWorkspaceLogo: vi.fn(async () => undefined),
        onCreateWorkspace: vi.fn(async () => 'w1'),
        onDeleteWorkspace: vi.fn(async () => undefined),
        onUpdateWorkspaceDetails: vi.fn(async () => undefined),
      })
    );

    expect(result.current.isAdmin).toBe(true);
    expect(result.current.canEditCatalogs).toBe(true);
    expect(result.current.canManageCloudLogs).toBe(true);
    expect(result.current.catalogTab).toBe('categories');
    expect(result.current.backupFeedback).toBeNull();
  });
});
