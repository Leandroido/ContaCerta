import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type React from 'react';
import { useIngredientCatalog } from '@/src/hooks/useIngredientCatalog';
import type { Ingredient } from '@/src/types/ledger';

const flour: Ingredient = {
  id: 'i1',
  ownerId: 'u1',
  name: 'Farinha',
  unit: 'g',
  packageQuantity: 1000,
  packagePriceCents: 1000,
  notes: '',
  createdAtMs: 1,
  updatedAtMs: 1,
};

describe('useIngredientCatalog', () => {
  it('gerencia criação, edição, filtro e exclusão de ingredientes', async () => {
    const onCreateIngredient = vi.fn(async () => 'i2');
    const onUpdateIngredient = vi.fn(async () => {});
    const onDeleteIngredient = vi.fn(async () => {});
    const onClearPersisted = vi.fn();

    const { result } = renderHook(() =>
      useIngredientCatalog({
        todayIso: '2026-12-19',
        ingredients: [flour],
        ingredientPriceHistory: [],
        recipeItems: [],
        onCreateIngredient,
        onUpdateIngredient,
        onDeleteIngredient,
        onClearPersisted,
      })
    );

    expect(result.current.filteredIngredients).toHaveLength(1);
    act(() => result.current.setIngSearch('xyz'));
    expect(result.current.filteredIngredients).toHaveLength(0);

    act(() => {
      result.current.openCreateIngredientModal();
      result.current.setIngForm((f) => ({
        ...f,
        name: 'Açúcar',
        packageQuantityText: '1',
        packagePriceText: '5,00',
      }));
    });
    await act(async () => {
      await result.current.handleIngredientSubmit({ preventDefault: vi.fn() } as unknown as React.FormEvent);
    });
    expect(onCreateIngredient).toHaveBeenCalledTimes(1);
    expect(onClearPersisted).toHaveBeenCalledTimes(1);
    expect(result.current.ingModalOpen).toBe(false);

    act(() => result.current.openEditIngredientModal(flour));
    await act(async () => {
      await result.current.handleIngredientSubmit({ preventDefault: vi.fn() } as unknown as React.FormEvent);
    });
    expect(onUpdateIngredient).toHaveBeenCalledWith('i1', expect.anything(), { forceLogHistory: true });

    await act(async () => {
      await result.current.handleDeleteIngredient('i1');
    });
    expect(onDeleteIngredient).toHaveBeenCalledWith('i1');
    expect(result.current.confirmDeleteIngId).toBeNull();
  });
});
