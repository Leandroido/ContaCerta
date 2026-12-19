import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useSettingsMaintenance } from '@/src/hooks/useSettingsMaintenance';

vi.mock('@/src/hooks/settings/useSettingsBackup', () => ({
  useSettingsBackup: vi.fn(() => ({ exporting: false, backupError: null })),
}));
vi.mock('@/src/hooks/settings/useSettingsErrorLogs', () => ({
  useSettingsErrorLogs: vi.fn(() => ({ mergedErrorLogs: [], logFeedback: null })),
}));

describe('useSettingsMaintenance', () => {
  it('combina retorno de backup e logs de erro', () => {
    const { result } = renderHook(() =>
      useSettingsMaintenance({} as Parameters<typeof useSettingsMaintenance>[0])
    );

    expect(result.current).toEqual({
      exporting: false,
      backupError: null,
      mergedErrorLogs: [],
      logFeedback: null,
    });
  });
});
