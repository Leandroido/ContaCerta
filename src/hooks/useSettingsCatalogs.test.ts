import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useSettingsCatalogs } from '@/src/hooks/useSettingsCatalogs';

describe('useSettingsCatalogs', () => {
  it('importa cadastros padrão e expõe feedback consolidado', async () => {
    const onInitializeDefaultCatalogs = vi.fn(async () => ({
      addedCategories: 2,
      addedUnits: 3,
      addedPaymentMethods: 1,
    }));

    const { result } = renderHook(() =>
      useSettingsCatalogs({ customUnits: [], onInitializeDefaultCatalogs })
    );

    await act(async () => {
      await result.current.handleImportDefaultCatalogs();
    });

    expect(onInitializeDefaultCatalogs).toHaveBeenCalledTimes(1);
    expect(result.current.catalogFeedback?.type).toBe('success');
    expect(result.current.catalogFeedback?.text).toContain('2 categoria(s)');
  });
});
