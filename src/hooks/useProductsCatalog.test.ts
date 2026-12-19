import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useProductsCatalog } from '@/src/hooks/useProductsCatalog';

describe('useProductsCatalog', () => {
  it('integra abas, modais, filtros e catálogo de ingredientes', () => {
    const { result } = renderHook(() =>
      useProductsCatalog({
        products: [],
        categories: [],
        customUnits: [],
        ingredients: [],
        ingredientPriceHistory: [],
        recipeItems: [],
        kitItems: [],
        onSaveProductWithRecipe: vi.fn(async () => 'p1'),
        onToggleActive: vi.fn(async () => {}),
        onToggleShowInSales: vi.fn(async () => {}),
        onDeleteProduct: vi.fn(async () => {}),
        onCreateIngredient: vi.fn(async () => 'i1'),
        onUpdateIngredient: vi.fn(async () => {}),
        onDeleteIngredient: vi.fn(async () => {}),
      })
    );

    expect(result.current.viewTab).toBe('products');
    act(() => result.current.setViewTab('ingredients'));
    expect(result.current.viewTab).toBe('ingredients');

    act(() => result.current.openCreateProductModal());
    expect(result.current.modalOpen).toBe(true);
  });
});
