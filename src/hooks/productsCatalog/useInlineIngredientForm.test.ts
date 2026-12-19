import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useInlineIngredientForm } from '@/src/hooks/productsCatalog/useInlineIngredientForm';
import type { ProductFormState, RecipeDraftRow } from '@/src/types/productsCatalog';

describe('useInlineIngredientForm', () => {
  it('valida quantidade e preço antes de chamar onCreateIngredient', async () => {
    const onCreateIngredient = vi.fn(async () => 'ing-new');
    const { result } = renderHook(() =>
      useInlineIngredientForm({
        todayIso: '2026-12-19',
        onCreateIngredient,
        setForm: vi.fn(),
        setRecipeRows: vi.fn(),
        setRecipeActionError: vi.fn(),
      })
    );

    act(() => {
      result.current.setInlineIngForm((f) => ({ ...f, packageQuantityText: '0' }));
    });
    await act(async () => {
      await result.current.handleSaveInlineIngredient();
    });
    expect(result.current.inlineIngError).toContain('quantidade');
    expect(onCreateIngredient).not.toHaveBeenCalled();

    act(() => {
      result.current.setInlineIngForm((f) => ({
        ...f,
        packageQuantityText: '1',
        packagePriceText: 'abc',
      }));
    });
    await act(async () => {
      await result.current.handleSaveInlineIngredient();
    });
    expect(result.current.inlineIngError).toContain('preço');
  });

  it('salva ingrediente, anexa linha na receita e fecha formulário inline', async () => {
    const onCreateIngredient = vi.fn(async () => 'ing-99');
    let formState = { recipeCompleted: true } as ProductFormState;
    let rows: RecipeDraftRow[] = [];
    const setForm = vi.fn((updater) => {
      formState = typeof updater === 'function' ? updater(formState) : updater;
    });
    const setRecipeRows = vi.fn((updater) => {
      rows = typeof updater === 'function' ? updater(rows) : updater;
    });
    const setRecipeActionError = vi.fn();

    const { result } = renderHook(() =>
      useInlineIngredientForm({
        todayIso: '2026-12-19',
        onCreateIngredient,
        setForm,
        setRecipeRows,
        setRecipeActionError,
      })
    );

    act(() => {
      result.current.setShowInlineIngForm(true);
      result.current.setInlineIngForm((f) => ({
        ...f,
        name: 'Açúcar',
        unit: 'kg',
        packageQuantityText: '1',
        packagePriceText: '5,50',
      }));
    });

    await act(async () => {
      await result.current.handleSaveInlineIngredient();
    });

    expect(onCreateIngredient).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Açúcar', unit: 'kg', packageQuantity: 1, packagePriceCents: 550 })
    );
    expect(formState.recipeCompleted).toBe(false);
    expect(rows).toHaveLength(1);
    expect(rows[0].ingredientId).toBe('ing-99');
    expect(result.current.showInlineIngForm).toBe(false);
  });
});
