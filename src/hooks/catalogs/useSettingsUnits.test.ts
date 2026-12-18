import type React from 'react';
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useSettingsUnits } from '@/src/hooks/catalogs/useSettingsUnits';
import type { CustomUnit } from '@/src/types/ledger';

describe('useSettingsUnits', () => {
  it('filtra auto-referência nas opções de conversão e executa CRUD', async () => {
    const setCatalogFeedback = vi.fn();
    const onCreateCustomUnit = vi.fn(async () => ({ id: 'u1', code: 'cx', label: 'Caixa' } as CustomUnit));
    const onUpdateCustomUnit = vi.fn(async () => undefined);
    const onDeleteCustomUnit = vi.fn(async () => undefined);

    const { result } = renderHook(() =>
      useSettingsUnits({
        customUnits: [],
        setCatalogFeedback,
        onCreateCustomUnit,
        onUpdateCustomUnit,
        onDeleteCustomUnit,
      })
    );

    act(() => {
      result.current.setNewUnitCode('kg');
      result.current.setNewUnitLabel('Quilo');
    });
    expect(result.current.createConversionOptions.some((o) => o.value.toLowerCase() === 'kg')).toBe(false);

    await act(async () => {
      await result.current.handleCreateUnitSubmit({ preventDefault: vi.fn() } as unknown as React.FormEvent);
    });
    expect(onCreateCustomUnit).toHaveBeenCalledWith({ code: 'kg', label: 'Quilo' });

    act(() => {
      result.current.setEditingUnitId('u1');
      result.current.setEditUnitCode('cx');
      result.current.setEditUnitLabel('Caixa 12');
    });
    await act(async () => {
      await result.current.handleSaveUnitEdit('u1');
      await result.current.handleDeleteUnitConfirm('u1');
    });
    expect(onUpdateCustomUnit).toHaveBeenCalledWith('u1', { code: 'cx', label: 'Caixa 12' });
    expect(onDeleteCustomUnit).toHaveBeenCalledWith('u1');
  });
});
