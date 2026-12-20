import type React from 'react';
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

const resizeLogoFileToDataUrl = vi.fn(async (_file: File) => 'data:image/png;base64,ABC');
vi.mock('@/src/services/logoService', () => ({
  resizeLogoFileToDataUrl: (file: File) => resizeLogoFileToDataUrl(file),
}));

import { useSettingsWorkspaces } from '@/src/hooks/settings/useSettingsWorkspaces';
import type { Workspace } from '@/src/types/ledger';

function makeWorkspace(): Workspace {
  return {
    id: 'w1',
    name: 'Padaria Central',
    ownerId: 'u1',
    pixKey: '123456',
    createdAtMs: 1,
    updatedAtMs: 1,
  };
}

function fakeSubmitEvent(): React.FormEvent {
  return { preventDefault: vi.fn() } as unknown as React.FormEvent;
}

describe('useSettingsWorkspaces', () => {
  it('cria empresa, limpa formulário e atualiza feedback de sucesso', async () => {
    const onCreateWorkspace = vi.fn(async () => 'w2');
    const { result } = renderHook(() =>
      useSettingsWorkspaces({
        activeWorkspace: makeWorkspace(),
        onCreateWorkspace,
        onDeleteWorkspace: vi.fn(async () => undefined),
        onUpdateWorkspaceDetails: vi.fn(async () => undefined),
        onUpdateWorkspaceLogo: vi.fn(async () => undefined),
      })
    );

    act(() => {
      result.current.setNewCompanyName('Filial Sul');
      result.current.setNewCompanyPixKey('pix@sul.com');
    });
    await act(async () => {
      await result.current.handleCreateCompany(fakeSubmitEvent());
    });

    expect(onCreateWorkspace).toHaveBeenCalledWith('Filial Sul', 'pix@sul.com');
    expect(result.current.newCompanyName).toBe('');
    expect(result.current.createCompanySuccess).toContain('Filial Sul');
  });

  it('atualiza detalhes, exclui empresa e remove logotipo', async () => {
    const onDeleteWorkspace = vi.fn(async () => undefined);
    const onUpdateWorkspaceDetails = vi.fn(async () => undefined);
    const onUpdateWorkspaceLogo = vi.fn(async () => undefined);
    const { result } = renderHook(() =>
      useSettingsWorkspaces({
        activeWorkspace: makeWorkspace(),
        onCreateWorkspace: vi.fn(async () => 'w2'),
        onDeleteWorkspace,
        onUpdateWorkspaceDetails,
        onUpdateWorkspaceLogo,
      })
    );

    act(() => result.current.setCompanyName('Padaria Nova'));
    await act(async () => {
      await result.current.handleSaveName(fakeSubmitEvent());
      await result.current.handleDeleteCompany('w2', 'Filial');
      await result.current.handleRemoveLogo();
    });

    expect(onUpdateWorkspaceDetails).toHaveBeenCalledWith('Padaria Nova', '123456');
    expect(onDeleteWorkspace).toHaveBeenCalledWith('w2');
    expect(onUpdateWorkspaceLogo).toHaveBeenCalledWith(null);
    expect(result.current.logoSuccess).toContain('removido');
  });

  it('redimensiona e envia logotipo ao selecionar arquivo', async () => {
    const onUpdateWorkspaceLogo = vi.fn(async () => undefined);
    const { result } = renderHook(() =>
      useSettingsWorkspaces({
        activeWorkspace: makeWorkspace(),
        onCreateWorkspace: vi.fn(async () => 'w2'),
        onDeleteWorkspace: vi.fn(async () => undefined),
        onUpdateWorkspaceDetails: vi.fn(async () => undefined),
        onUpdateWorkspaceLogo,
      })
    );

    const file = new File(['img'], 'logo.png', { type: 'image/png' });
    const event = { target: { files: [file], value: 'logo.png' } } as unknown as React.ChangeEvent<HTMLInputElement>;
    await act(async () => {
      await result.current.handleLogoFileChange(event);
    });

    expect(resizeLogoFileToDataUrl).toHaveBeenCalledWith(file);
    expect(onUpdateWorkspaceLogo).toHaveBeenCalledWith('data:image/png;base64,ABC');
    expect(result.current.logoSuccess).toContain('salvo');
  });

  it('trata erros (Error e fallback) em criar, excluir, editar e gerenciar logo, além de seleção vazia', async () => {
    const onCreateWorkspace = vi.fn().mockRejectedValueOnce(new Error('Falha criar')).mockRejectedValueOnce('raw');
    const onDeleteWorkspace = vi.fn().mockRejectedValueOnce(new Error('Falha excluir')).mockRejectedValueOnce('raw');
    const onUpdateWorkspaceDetails = vi.fn().mockRejectedValueOnce(new Error('Falha nome')).mockRejectedValueOnce('raw');
    const onUpdateWorkspaceLogo = vi
      .fn()
      .mockRejectedValueOnce(new Error('Falha logo'))
      .mockRejectedValueOnce('raw')
      .mockRejectedValueOnce(new Error('Falha remover'))
      .mockRejectedValueOnce('raw');

    const { result } = renderHook(() =>
      useSettingsWorkspaces({
        activeWorkspace: null,
        onCreateWorkspace,
        onDeleteWorkspace,
        onUpdateWorkspaceDetails,
        onUpdateWorkspaceLogo,
      })
    );

    expect(result.current.companyName).toBe('');
    expect(result.current.companyPixKey).toBe('');

    const emptyEvent = { target: { files: [], value: '' } } as unknown as React.ChangeEvent<HTMLInputElement>;
    const file = new File(['img'], 'logo.png', { type: 'image/png' });
    const fileEvent = { target: { files: [file], value: 'logo.png' } } as unknown as React.ChangeEvent<HTMLInputElement>;

    await act(async () => {
      await result.current.handleLogoFileChange(emptyEvent);
      await result.current.handleCreateCompany(fakeSubmitEvent());
    });
    expect(result.current.createCompanyError).toBe('Falha criar');

    await act(async () => {
      await result.current.handleCreateCompany(fakeSubmitEvent());
    });
    expect(result.current.createCompanyError).toBe('Não foi possível criar a empresa.');

    await act(async () => {
      await result.current.handleDeleteCompany('w1', 'Padaria');
    });
    expect(result.current.deleteCompanyError).toBe('Falha excluir');

    await act(async () => {
      await result.current.handleDeleteCompany('w1', 'Padaria');
    });
    expect(result.current.deleteCompanyError).toBe('Não foi possível excluir a empresa.');

    await act(async () => {
      await result.current.handleSaveName(fakeSubmitEvent());
    });
    expect(result.current.nameFeedback).toBe('Falha nome');

    await act(async () => {
      await result.current.handleSaveName(fakeSubmitEvent());
    });
    expect(result.current.nameFeedback).toBe('Erro ao atualizar dados da empresa.');

    await act(async () => {
      await result.current.handleLogoFileChange(fileEvent);
    });
    expect(result.current.logoError).toBe('Falha logo');

    await act(async () => {
      await result.current.handleLogoFileChange(fileEvent);
    });
    expect(result.current.logoError).toBe('Não foi possível carregar ou salvar a imagem.');

    await act(async () => {
      await result.current.handleRemoveLogo();
    });
    expect(result.current.logoError).toBe('Falha remover');

    await act(async () => {
      await result.current.handleRemoveLogo();
    });
    expect(result.current.logoError).toBe('Não foi possível remover o logotipo.');
  });
});
