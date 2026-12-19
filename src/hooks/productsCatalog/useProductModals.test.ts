import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useProductModals } from '@/src/hooks/productsCatalog/useProductModals';
import type { Product, RecipeItem } from '@/src/types/ledger';

const makeProduct = (id: string, isKit = false): Product => ({
  id,
  ownerId: 'u1',
  name: 'Bolo',
  sku: 'B1',
  category: 'Doces',
  unit: 'un',
  unitPriceCents: 2500,
  costPriceCents: 1000,
  isKit,
  active: true,
  createdAtMs: 1,
  updatedAtMs: 1,
});

const recipeItems: RecipeItem[] = [
  {
    id: 'r1',
    ownerId: 'u1',
    productId: 'p1',
    ingredientId: 'ing1',
    ingredientNameSnapshot: 'Farinha',
    quantity: 200,
    unit: 'g',
    createdAtMs: 1,
    updatedAtMs: 1,
  },
];

describe('useProductModals', () => {
  it('abre modais de criação, edição e duplicação de produto e kit', () => {
    const onResetInlineAndErrors = vi.fn();
    const setActionError = vi.fn();
    const { result } = renderHook(() =>
      useProductModals({
        products: [makeProduct('p1')],
        recipeItems,
        onResetInlineAndErrors,
        setActionError,
      })
    );

    act(() => result.current.openCreateProductModal());
    expect(result.current.modalOpen).toBe(true);
    expect(result.current.editingProduct).toBeNull();

    act(() => result.current.openEditProductModal(makeProduct('p1')));
    expect(result.current.editingProduct?.id).toBe('p1');
    expect(result.current.recipeRows).toHaveLength(1);

    act(() => result.current.openEditProductModal(makeProduct('k1', true)));
    expect(result.current.kitModalOpen).toBe(true);
    expect(result.current.editingKit?.id).toBe('k1');

    act(() => result.current.openDuplicateProductModal(makeProduct('p1')));
    expect(result.current.duplicatingProduct).toBe(true);
    expect(result.current.form.name).toBe('Bolo (cópia)');

    act(() => result.current.openDuplicateProductModal(makeProduct('k1', true)));
    expect(result.current.duplicatingKit?.id).toBe('k1');
  });

  it('converte kit para produto e alterna produto para kit', () => {
    const { result } = renderHook(() =>
      useProductModals({
        products: [],
        recipeItems: [],
        onResetInlineAndErrors: vi.fn(),
        setActionError: vi.fn(),
      })
    );

    const kit = makeProduct('k1', true);
    act(() =>
      result.current.handleStartConvertKitToProduct({
        kit,
        name: 'Bolo Convertido',
        category: 'Doces',
        unit: 'un',
        sku: 'BK1',
        priceText: '30,00',
        active: true,
        showInSales: true,
        ingredientItems: [{ ingredientId: 'ing1', quantityText: '2', unit: 'g' }],
      })
    );
    expect(result.current.convertingFromKit).toBe(true);
    expect(result.current.modalOpen).toBe(true);
    expect(result.current.kitModalOpen).toBe(false);
    expect(result.current.recipeRows).toHaveLength(1);

    act(() => result.current.switchProductModalToKit(kit));
    expect(result.current.modalOpen).toBe(false);
    expect(result.current.kitModalOpen).toBe(true);
  });
});
