import type React from 'react';
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useSettingsPaymentMethods } from '@/src/hooks/catalogs/useSettingsPaymentMethods';
import type { WorkspacePaymentMethod } from '@/src/types/ledger';

describe('useSettingsPaymentMethods', () => {
  it('gera código automaticamente na criação e executa edição/exclusão', async () => {
    const setCatalogFeedback = vi.fn();
    const onCreatePaymentMethod = vi.fn(
      async () => ({ id: 'pm1', label: 'Pix Instantâneo', code: 'pix_instantaneo', active: true } as WorkspacePaymentMethod)
    );
    const onUpdatePaymentMethod = vi.fn(async () => undefined);
    const onDeletePaymentMethod = vi.fn(async () => undefined);

    const { result } = renderHook(() =>
      useSettingsPaymentMethods({ setCatalogFeedback, onCreatePaymentMethod, onUpdatePaymentMethod, onDeletePaymentMethod })
    );

    act(() => result.current.setNewPmLabel('Pix Instantâneo'));
    await act(async () => {
      await result.current.handleCreatePmSubmit({ preventDefault: vi.fn() } as unknown as React.FormEvent);
    });
    expect(onCreatePaymentMethod).toHaveBeenCalledWith({
      label: 'Pix Instantâneo',
      code: 'pix_instantaneo',
      active: true,
    });

    act(() => {
      result.current.setEditingPmId('pm1');
      result.current.setEditPmLabel('Pix');
      result.current.setEditPmCode('pix');
      result.current.setEditPmActive(false);
    });
    await act(async () => {
      await result.current.handleSavePmEdit('pm1');
      await result.current.handleDeletePmConfirm('pm1');
    });
    expect(onUpdatePaymentMethod).toHaveBeenCalledWith('pm1', { label: 'Pix', code: 'pix', active: false });
    expect(onDeletePaymentMethod).toHaveBeenCalledWith('pm1');
  });
});
