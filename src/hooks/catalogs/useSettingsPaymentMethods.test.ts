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

  it('respeita código explícito informado pelo usuário ao criar', async () => {
    const setCatalogFeedback = vi.fn();
    const onCreatePaymentMethod = vi.fn(
      async () => ({ id: 'pm2', label: 'Vale', code: 'vale_refeicao', active: false } as WorkspacePaymentMethod)
    );

    const { result } = renderHook(() => useSettingsPaymentMethods({ setCatalogFeedback, onCreatePaymentMethod }));

    act(() => {
      result.current.setNewPmLabel('Vale');
      result.current.setNewPmCode('vale_refeicao');
      result.current.setNewPmActive(false);
    });
    await act(async () => {
      await result.current.handleCreatePmSubmit({ preventDefault: vi.fn() } as unknown as React.FormEvent);
    });

    expect(onCreatePaymentMethod).toHaveBeenCalledWith({
      label: 'Vale',
      code: 'vale_refeicao',
      active: false,
    });
    expect(result.current.newPmLabel).toBe('');
    expect(result.current.newPmCode).toBe('');
    expect(result.current.newPmActive).toBe(true);
  });

  it('ignora ações quando callbacks não são fornecidos', async () => {
    const setCatalogFeedback = vi.fn();
    const { result } = renderHook(() => useSettingsPaymentMethods({ setCatalogFeedback }));

    await act(async () => {
      await result.current.handleCreatePmSubmit({ preventDefault: vi.fn() } as unknown as React.FormEvent);
      await result.current.handleSavePmEdit('pm1');
      await result.current.handleDeletePmConfirm('pm1');
    });

    expect(setCatalogFeedback).not.toHaveBeenCalled();
    expect(result.current.savingPm).toBe(false);
  });

  it('exibe feedback de erro e reseta estado ao falhar em criar, editar ou excluir', async () => {
    const setCatalogFeedback = vi.fn();
    const onCreatePaymentMethod = vi.fn().mockRejectedValueOnce(new Error('Falha criar')).mockRejectedValueOnce('err');
    const onUpdatePaymentMethod = vi.fn().mockRejectedValueOnce(new Error('Falha editar')).mockRejectedValueOnce('err');
    const onDeletePaymentMethod = vi.fn().mockRejectedValueOnce(new Error('Falha excluir')).mockRejectedValueOnce('err');

    const { result } = renderHook(() =>
      useSettingsPaymentMethods({
        setCatalogFeedback,
        onCreatePaymentMethod,
        onUpdatePaymentMethod,
        onDeletePaymentMethod,
      })
    );

    act(() => result.current.setConfirmDeletePmId('pm1'));

    await act(async () => {
      await result.current.handleCreatePmSubmit({ preventDefault: vi.fn() } as unknown as React.FormEvent);
      await result.current.handleCreatePmSubmit({ preventDefault: vi.fn() } as unknown as React.FormEvent);
      await result.current.handleSavePmEdit('pm1');
      await result.current.handleSavePmEdit('pm1');
      await result.current.handleDeletePmConfirm('pm1');
      await result.current.handleDeletePmConfirm('pm1');
    });

    expect(setCatalogFeedback).toHaveBeenCalledWith({ type: 'error', text: 'Falha criar' });
    expect(setCatalogFeedback).toHaveBeenCalledWith({ type: 'error', text: 'Erro ao cadastrar forma de pagamento.' });
    expect(setCatalogFeedback).toHaveBeenCalledWith({ type: 'error', text: 'Falha editar' });
    expect(setCatalogFeedback).toHaveBeenCalledWith({ type: 'error', text: 'Erro ao atualizar forma de pagamento.' });
    expect(setCatalogFeedback).toHaveBeenCalledWith({ type: 'error', text: 'Falha excluir' });
    expect(setCatalogFeedback).toHaveBeenCalledWith({ type: 'error', text: 'Erro ao excluir forma de pagamento.' });
    expect(result.current.confirmDeletePmId).toBeNull();
    expect(result.current.savingPm).toBe(false);
  });
});
