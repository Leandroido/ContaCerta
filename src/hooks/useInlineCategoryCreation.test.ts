import { describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useInlineCategoryCreation } from './useInlineCategoryCreation';

describe('useInlineCategoryCreation', () => {
  it('salva categoria válida no banco, atualiza valor e fecha modo edição', async () => {
    const onChange = vi.fn();
    const onCreateCategory = vi.fn().mockResolvedValue({
      id: 'cat-1',
      ownerId: 'ws-1',
      name: 'Salgados',
      createdAtMs: 1,
      updatedAtMs: 1,
    });

    const { result } = renderHook(() =>
      useInlineCategoryCreation({
        value: '  Salgados  ',
        onChange,
        onCreateCategory,
      })
    );

    act(() => {
      result.current.openCustomMode(false);
    });
    expect(result.current.customMode).toBe(true);

    await act(async () => {
      await result.current.handleSaveInlineCategory();
    });

    expect(onCreateCategory).toHaveBeenCalledWith({ name: 'Salgados' });
    expect(onChange).toHaveBeenCalledWith('Salgados');
    expect(result.current.customMode).toBe(false);
  });

  it('valida nome vazio e exibe erro quando persistência falha', async () => {
    const onCreateCategory = vi.fn().mockRejectedValueOnce(new Error('Falha de rede'));

    const { result: emptyResult } = renderHook(() =>
      useInlineCategoryCreation({ value: '   ', onChange: vi.fn(), onCreateCategory })
    );
    await act(async () => {
      await emptyResult.current.handleSaveInlineCategory();
    });
    expect(emptyResult.current.error).toBe('Informe o nome da categoria.');

    const { result: errResult } = renderHook(() =>
      useInlineCategoryCreation({ value: 'Doces', onChange: vi.fn(), onCreateCategory })
    );
    await act(async () => {
      await errResult.current.handleSaveInlineCategory();
    });
    expect(errResult.current.error).toBe('Falha de rede');
  });
});
