import React from 'react';
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useIngredientPurchaseForm } from '@/src/hooks/useIngredientPurchaseForm';
import type { Ingredient } from '@/src/types/ledger';

const ingredients: Ingredient[] = [
  {
    id: 'ing-1',
    ownerId: 'u1',
    name: 'Farinha',
    unit: 'kg',
    packageQuantity: 1,
    packagePriceCents: 600,
    notes: '',
    createdAtMs: 1,
    updatedAtMs: 1,
  },
  {
    id: 'ing-2',
    ownerId: 'u1',
    name: 'Açúcar',
    unit: 'g',
    packageQuantity: 500,
    packagePriceCents: 450,
    notes: '',
    createdAtMs: 2,
    updatedAtMs: 2,
  },
];

function createOptions(overrideIngredients: Ingredient[] = ingredients) {
  return {
    ingredients: overrideIngredients,
    customUnits: [],
    recipeItems: [],
    onClose: vi.fn(),
    onCreateIngredient: vi.fn().mockResolvedValue('ing-new'),
    onRegisterPurchase: vi.fn().mockResolvedValue({
      updatedIngredientsCount: 1,
      affectedProductsCount: 2,
      totalSpentCents: 600,
    }),
    onPurchaseCompleted: vi.fn(),
  };
}

function makeFormEvent(): React.FormEvent {
  return { preventDefault: vi.fn() } as unknown as React.FormEvent;
}

describe('useIngredientPurchaseForm', () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  it('inicializa com o primeiro ingrediente ou vazio quando não há insumos', () => {
    const filled = renderHook(() => useIngredientPurchaseForm(createOptions()));
    expect(filled.result.current.rows).toHaveLength(1);
    expect(filled.result.current.rows[0].ingredientId).toBe('ing-1');
    expect(filled.result.current.showNewIng).toBe(false);

    const empty = renderHook(() => useIngredientPurchaseForm(createOptions([])));
    expect(empty.result.current.rows).toHaveLength(0);
    expect(empty.result.current.showNewIng).toBe(true);
  });

  it('adiciona, troca e remove linhas de compra preenchendo os dados do ingrediente', () => {
    const { result } = renderHook(() => useIngredientPurchaseForm(createOptions()));
    const firstKey = result.current.rows[0].key;

    act(() => {
      result.current.handleAddRow();
    });
    expect(result.current.rows).toHaveLength(2);
    expect(result.current.rows[1].ingredientId).toBe('ing-2');

    act(() => {
      result.current.handleChangeIngredient(firstKey, 'ing-2');
    });
    expect(result.current.rows[0].ingredientId).toBe('ing-2');
    expect(result.current.rows[0].unit).toBe('g');
    expect(result.current.rows[0].quantityText).toBe('500');
    expect(result.current.rows[0].priceText).toBe('4,50');

    act(() => {
      result.current.handleChangeIngredient(firstKey, 'id-inexistente');
    });
    expect(result.current.rows[0].ingredientId).toBe('id-inexistente');

    act(() => {
      result.current.handleRemoveRow(firstKey);
    });
    expect(result.current.rows).toHaveLength(1);
  });

  it('exibe erro de validação ao tentar enviar lista vazia ou valor inválido', async () => {
    const options = createOptions([]);
    const { result } = renderHook(() => useIngredientPurchaseForm(options));

    await act(async () => {
      await result.current.handleSubmit(makeFormEvent());
    });

    expect(result.current.error).toBe('Adicione pelo menos um ingrediente na lista da compra.');
    expect(options.onRegisterPurchase).not.toHaveBeenCalled();
  });

  it('registra compra com sucesso, notifica resumo e limpa persistência ao fechar', async () => {
    const options = createOptions();
    const { result } = renderHook(() => useIngredientPurchaseForm(options));

    await act(async () => {
      await result.current.handleSubmit(makeFormEvent());
    });

    expect(options.onRegisterPurchase).toHaveBeenCalledTimes(1);
    expect(options.onPurchaseCompleted).toHaveBeenCalledWith(
      expect.stringContaining('1 ingrediente atualizado e 2 receitas recalculadas')
    );
    expect(options.onClose).toHaveBeenCalledTimes(1);
    expect(result.current.submitting).toBe(false);
    expect(result.current.error).toBeNull();
  });

  it('trata erro de instância Error e erro genérico ao registrar compra', async () => {
    const options = createOptions();
    options.onRegisterPurchase.mockRejectedValueOnce(new Error('Falha de rede'));
    const { result } = renderHook(() => useIngredientPurchaseForm(options));

    await act(async () => {
      await result.current.handleSubmit(makeFormEvent());
    });
    expect(result.current.error).toBe('Falha de rede');
    expect(result.current.submitting).toBe(false);

    options.onRegisterPurchase.mockRejectedValueOnce('erro-desconhecido');
    await act(async () => {
      await result.current.handleSubmit(makeFormEvent());
    });
    expect(result.current.error).toBe('Erro ao registrar entrada de compra.');
  });

  it('restaura rascunho salvo em sessionStorage e limpa ao chamar handleClose', () => {
    sessionStorage.setItem(
      'contacerta:form:ingredient_purchase',
      JSON.stringify({
        purchaseDate: '2026-03-01',
        supplierOrNotes: 'Atacadão',
        rows: [
          {
            key: 'restored-1',
            ingredientId: 'ing-2',
            quantityText: '250',
            unit: 'g',
            priceText: '3,00',
            notes: 'Promoção',
          },
        ],
        showNewIng: false,
        newIngName: '',
        newIngQtyText: '1',
        newIngUnit: 'kg',
        newIngPriceText: '',
      })
    );

    const options = createOptions();
    const { result } = renderHook(() => useIngredientPurchaseForm(options));

    expect(result.current.purchaseDate).toBe('2026-03-01');
    expect(result.current.supplierOrNotes).toBe('Atacadão');
    expect(result.current.rows[0].key).toBe('restored-1');

    act(() => {
      result.current.handleClose();
    });
    expect(sessionStorage.getItem('contacerta:form:ingredient_purchase')).toBeNull();
    expect(options.onClose).toHaveBeenCalledTimes(1);
  });
});
