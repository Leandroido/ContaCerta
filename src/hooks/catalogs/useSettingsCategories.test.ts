import type React from 'react';
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useSettingsCategories } from '@/src/hooks/catalogs/useSettingsCategories';
import type { ProductCategory } from '@/src/types/ledger';

describe('useSettingsCategories', () => {
  it('cria, edita e exclui categoria atualizando feedback', async () => {
    const setCatalogFeedback = vi.fn();
    const onCreateCategory = vi.fn(async () => ({ id: 'c1', name: 'Bolos' } as ProductCategory));
    const onUpdateCategory = vi.fn(async () => undefined);
    const onDeleteCategory = vi.fn(async () => undefined);

    const { result } = renderHook(() =>
      useSettingsCategories({ setCatalogFeedback, onCreateCategory, onUpdateCategory, onDeleteCategory })
    );

    act(() => result.current.setNewCategoryName('Bolos'));
    await act(async () => {
      await result.current.handleCreateCategorySubmit({ preventDefault: vi.fn() } as unknown as React.FormEvent);
    });
    expect(onCreateCategory).toHaveBeenCalledWith({ name: 'Bolos' });
    expect(result.current.newCategoryName).toBe('');

    act(() => {
      result.current.setEditingCategoryId('c1');
      result.current.setEditCategoryName('Bolos Especiais');
    });
    await act(async () => {
      await result.current.handleSaveCategoryEdit('c1');
      await result.current.handleDeleteCategoryConfirm('c1');
    });
    expect(onUpdateCategory).toHaveBeenCalledWith('c1', { name: 'Bolos Especiais' });
    expect(onDeleteCategory).toHaveBeenCalledWith('c1');
    expect(result.current.editingCategoryId).toBeNull();
    expect(result.current.confirmDeleteCategoryId).toBeNull();
  });
});
