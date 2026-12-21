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

  it('informa quando cadastros padrão já existem, trata erro e alterna abas', async () => {
    const onInitializeDefaultCatalogs = vi
      .fn()
      .mockResolvedValueOnce({ addedCategories: 0, addedUnits: 0, addedPaymentMethods: 0 })
      .mockRejectedValueOnce(new Error('Falha ao importar'));

    const { result } = renderHook(() =>
      useSettingsCatalogs({ customUnits: [], onInitializeDefaultCatalogs })
    );

    act(() => result.current.setCatalogTab('units'));
    expect(result.current.catalogTab).toBe('units');

    await act(async () => {
      await result.current.handleImportDefaultCatalogs();
    });
    expect(result.current.catalogFeedback).toEqual({
      type: 'success',
      text: 'Todos os cadastros padrão (categorias, unidades básicas e formas de pagamento) já estavam salvos no banco.',
    });

    await act(async () => {
      await result.current.handleImportDefaultCatalogs();
    });
    expect(result.current.catalogFeedback).toEqual({
      type: 'error',
      text: 'Falha ao importar',
    });

    const { result: noHandlerResult } = renderHook(() => useSettingsCatalogs({ customUnits: [] }));
    await act(async () => {
      await noHandlerResult.current.handleImportDefaultCatalogs();
    });
    expect(noHandlerResult.current.catalogFeedback).toBeNull();
  });
});
