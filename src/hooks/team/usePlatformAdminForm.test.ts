import { describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { usePlatformAdminForm } from './usePlatformAdminForm';

describe('usePlatformAdminForm', () => {
  it('cria, edita e remove administrador Master atualizando feedback', async () => {
    const onCreatePlatformAdmin = vi.fn().mockResolvedValue(undefined);
    const onUpdatePlatformAdmin = vi.fn().mockResolvedValue(undefined);
    const onDeletePlatformAdmin = vi.fn().mockResolvedValue(undefined);

    const { result } = renderHook(() =>
      usePlatformAdminForm({
        onCreatePlatformAdmin,
        onUpdatePlatformAdmin,
        onDeletePlatformAdmin,
      })
    );

    act(() => {
      result.current.setNewAdminEmail('master@contacerta.app');
      result.current.setNewAdminLabel('Suporte');
    });

    await act(async () => {
      await result.current.handleCreateAdminSubmit({ preventDefault: vi.fn() } as unknown as React.FormEvent);
    });

    expect(onCreatePlatformAdmin).toHaveBeenCalledWith({
      email: 'master@contacerta.app',
      label: 'Suporte',
    });
    expect(result.current.newAdminEmail).toBe('');
    expect(result.current.adminFeedback?.type).toBe('success');

    act(() => {
      result.current.setEditingAdminId('adm-1');
      result.current.setEditAdminEmail('edit@contacerta.app');
      result.current.setEditAdminLabel('Operação');
    });

    await act(async () => {
      await result.current.handleSaveAdminEdit('adm-1');
    });
    expect(onUpdatePlatformAdmin).toHaveBeenCalledWith('adm-1', {
      email: 'edit@contacerta.app',
      label: 'Operação',
    });
    expect(result.current.editingAdminId).toBeNull();

    await act(async () => {
      await result.current.handleDeleteAdmin('adm-1');
    });
    expect(onDeletePlatformAdmin).toHaveBeenCalledWith('adm-1');
    expect(result.current.confirmDeleteAdminId).toBeNull();
  });

  it('exibe erro em falhas de criação/edição/remoção e ignora ações sem handlers', async () => {
    const { result: emptyResult } = renderHook(() => usePlatformAdminForm({}));
    await act(async () => {
      await emptyResult.current.handleCreateAdminSubmit({ preventDefault: vi.fn() } as unknown as React.FormEvent);
      await emptyResult.current.handleSaveAdminEdit('adm-1');
      await emptyResult.current.handleDeleteAdmin('adm-1');
    });
    expect(emptyResult.current.adminFeedback).toBeNull();

    const { result } = renderHook(() =>
      usePlatformAdminForm({
        onCreatePlatformAdmin: vi.fn().mockRejectedValueOnce(new Error('E-mail inválido')),
        onUpdatePlatformAdmin: vi.fn().mockRejectedValueOnce('falha genérica'),
        onDeletePlatformAdmin: vi.fn().mockRejectedValueOnce(new Error('Sem permissão')),
      })
    );

    await act(async () => {
      await result.current.handleCreateAdminSubmit({ preventDefault: vi.fn() } as unknown as React.FormEvent);
    });
    expect(result.current.adminFeedback).toEqual({ type: 'error', text: 'E-mail inválido' });

    await act(async () => {
      await result.current.handleSaveAdminEdit('adm-1');
    });
    expect(result.current.adminFeedback).toEqual({
      type: 'error',
      text: 'Não foi possível atualizar o administrador Master.',
    });

    await act(async () => {
      await result.current.handleDeleteAdmin('adm-1');
    });
    expect(result.current.adminFeedback).toEqual({ type: 'error', text: 'Sem permissão' });
  });
});
