import { act, renderHook } from '@testing-library/react';
import type React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { useKitModalForm } from '@/src/hooks/useKitModalForm';
import type { Ingredient, Product } from '@/src/types/ledger';

const prod1: Product = {
  id: 'p1',
  ownerId: 'u1',
  name: 'Cupcake',
  sku: 'CP-1',
  category: 'Doces',
  unit: 'un',
  unitPriceCents: 1000,
  costPriceCents: 400,
  active: true,
  showInSales: true,
  createdAtMs: 1,
  updatedAtMs: 1,
};

const ing1: Ingredient = {
  id: 'ing_1',
  ownerId: 'u1',
  name: 'Laço',
  unit: 'un',
  packageQuantity: 10,
  packagePriceCents: 1000,
  notes: '',
  createdAtMs: 1,
  updatedAtMs: 1,
};

describe('useKitModalForm', () => {
  it('valida, monta composição completa do kit com insumo extra e chama onSaveKit ao enviar', async () => {
    const onSaveKit = vi.fn().mockResolvedValueOnce('kit_new');
    const onClose = vi.fn();

    const { result } = renderHook(() =>
      useKitModalForm({
        open: true,
        onClose,
        products: [prod1],
        customUnits: [],
        ingredients: [ing1],
        recipeItems: [],
        kitItems: [],
        editingKit: null,
        onSaveKit,
      })
    );

    act(() => {
      result.current.setName('Kit Cupcake');
      result.current.setPriceText('25,00');
      result.current.addComponentProduct('p1');
      result.current.addIngredientRow(ing1);
    });

    await act(async () => {
      await result.current.handleSubmit({ preventDefault: vi.fn() } as unknown as React.FormEvent);
    });

    expect(onSaveKit).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Kit Cupcake',
        unitPriceCents: 2500,
        items: [{ componentProductId: 'p1', quantity: 1 }],
        ingredientItems: [{ ingredientId: 'ing_1', quantity: 1, unit: 'un' }],
      })
    );
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
