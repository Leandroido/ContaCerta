import { act, renderHook } from '@testing-library/react';
import type React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { useProductActions } from '@/src/hooks/productsCatalog/useProductActions';
import type { Ingredient, Product } from '@/src/types/ledger';
import type { ProductFormState } from '@/src/types/productsCatalog';

const baseProduct: Product = {
  id: 'prod_1',
  ownerId: 'uid_1',
  name: 'Bolo de Fubá',
  sku: 'BOL-1',
  category: 'Bolos',
  unit: 'un',
  unitPriceCents: 2000,
  active: true,
  showInSales: true,
  createdAtMs: 1,
  updatedAtMs: 1,
};

const baseIngredient: Ingredient = {
  id: 'ing_1',
  ownerId: 'uid_1',
  name: 'Fubá',
  unit: 'kg',
  packageQuantity: 1,
  packagePriceCents: 800,
  notes: '',
  createdAtMs: 1,
  updatedAtMs: 1,
};

const baseForm: ProductFormState = {
  name: 'Bolo',
  sku: 'B1',
  category: '',
  unit: '',
  priceText: '20,00',
  manualCostText: '',
  recipeYieldText: '2',
  recipeNotes: '  Assar 40m  ',
  recipeCompleted: true,
  active: true,
  showInSales: true,
};

const fakeEvent = { preventDefault: vi.fn() } as unknown as React.FormEvent;

function makeOpts(overrides: Partial<Parameters<typeof useProductActions>[0]> = {}) {
  return {
    form: baseForm,
    recipeRows: [],
    editingProduct: null,
    ingredientsById: new Map([[baseIngredient.id, baseIngredient]]),
    onSaveProductWithRecipe: vi.fn(async () => 'prod_new'),
    onToggleActive: vi.fn(async () => undefined),
    onToggleShowInSales: vi.fn(async () => undefined),
    onDeleteProduct: vi.fn(async () => undefined),
    onClearPersisted: vi.fn(),
    setModalOpen: vi.fn(),
    setFormError: vi.fn(),
    setActionError: vi.fn(),
    setConfirmDeleteId: vi.fn(),
    ...overrides,
  };
}

describe('useProductActions', () => {
  it('validates price, manual cost, recipe yield and recipe lines before saving', async () => {
    const o1 = makeOpts({ form: { ...baseForm, priceText: 'abc' } });
    const { result: r1 } = renderHook(() => useProductActions(o1));
    await act(async () => {
      await r1.current.handleProductSubmit(fakeEvent);
    });
    expect(o1.setFormError).toHaveBeenCalledWith('Informe um preço de venda válido (ex.: 29,90).');

    const o2 = makeOpts({ form: { ...baseForm, manualCostText: 'xyz' } });
    const { result: r2 } = renderHook(() => useProductActions(o2));
    await act(async () => {
      await r2.current.handleProductSubmit(fakeEvent);
    });
    expect(o2.setFormError).toHaveBeenCalledWith(
      'Informe um custo unitário manual válido (ex.: 12,50) ou deixe em branco.'
    );

    const o3 = makeOpts({
      form: { ...baseForm, recipeYieldText: '0' },
      recipeRows: [{ key: '1', ingredientId: 'ing_1', quantityText: '0,5', unit: 'kg' }],
    });
    const { result: r3 } = renderHook(() => useProductActions(o3));
    await act(async () => {
      await r3.current.handleProductSubmit(fakeEvent);
    });
    expect(o3.setFormError).toHaveBeenCalledWith(
      'Informe um rendimento da receita válido (maior que zero).'
    );

    const o4 = makeOpts({
      recipeRows: [{ key: '1', ingredientId: '', quantityText: '1', unit: 'kg' }],
    });
    const { result: r4 } = renderHook(() => useProductActions(o4));
    await act(async () => {
      await r4.current.handleProductSubmit(fakeEvent);
    });
    expect(o4.setFormError).toHaveBeenCalledWith(
      'Selecione um ingrediente em todas as linhas da receita.'
    );
  });

  it('saves product with recipe or manual cost and handles save error fallback', async () => {
    const recipeOpts = makeOpts({
      editingProduct: baseProduct,
      recipeRows: [{ key: '1', ingredientId: 'ing_1', quantityText: '0,5', unit: 'kg' }],
    });
    const { result } = renderHook(() => useProductActions(recipeOpts));

    await act(async () => {
      await result.current.handleProductSubmit(fakeEvent);
    });
    expect(recipeOpts.onSaveProductWithRecipe).toHaveBeenCalledWith({
      productId: 'prod_1',
      product: expect.objectContaining({
        category: 'Geral',
        unit: 'un',
        unitPriceCents: 2000,
        costPriceCents: undefined,
        recipeNotes: 'Assar 40m',
        recipeCompleted: true,
      }),
      recipeItems: [{ ingredientId: 'ing_1', quantity: 0.5, unit: 'kg' }],
      recipeYield: 2,
      recipeNotes: 'Assar 40m',
      recipeCompleted: true,
    });
    expect(recipeOpts.onClearPersisted).toHaveBeenCalledTimes(1);
    expect(recipeOpts.setModalOpen).toHaveBeenCalledWith(false);

    const failOpts = makeOpts({
      form: { ...baseForm, manualCostText: '5,50' },
      onSaveProductWithRecipe: vi.fn().mockRejectedValueOnce(new Error('Falha ao salvar')),
    });
    const { result: rFail } = renderHook(() => useProductActions(failOpts));
    await act(async () => {
      await rFail.current.handleProductSubmit(fakeEvent);
    });
    expect(failOpts.onSaveProductWithRecipe).toHaveBeenCalledWith(
      expect.objectContaining({
        product: expect.objectContaining({ costPriceCents: 550, recipeCompleted: undefined }),
      })
    );
    expect(failOpts.setFormError).toHaveBeenCalledWith('Falha ao salvar');
  });

  it('handles delete, toggleActive and toggleShowInSales success and error reporting', async () => {
    const opts = makeOpts({
      onDeleteProduct: vi.fn().mockRejectedValueOnce(new Error('Erro excluir')),
      onToggleActive: vi.fn().mockRejectedValueOnce('raw'),
      onToggleShowInSales: vi.fn().mockRejectedValueOnce(new Error('Erro exibição')),
    });
    const { result } = renderHook(() => useProductActions(opts));

    await act(async () => {
      await result.current.handleDeleteProduct('prod_1');
    });
    expect(opts.setActionError).toHaveBeenCalledWith('Erro excluir');
    expect(opts.setConfirmDeleteId).toHaveBeenCalledWith(null);

    await act(async () => {
      await result.current.handleToggleActive(baseProduct);
    });
    expect(opts.setActionError).toHaveBeenCalledWith('Erro ao atualizar status do produto.');

    await act(async () => {
      await result.current.handleToggleShowInSales(baseProduct);
    });
    expect(opts.setActionError).toHaveBeenCalledWith('Erro exibição');
  });
});
