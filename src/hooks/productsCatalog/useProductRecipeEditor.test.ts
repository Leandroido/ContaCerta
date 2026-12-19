import React, { useState } from 'react';
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useProductRecipeEditor } from '@/src/hooks/productsCatalog/useProductRecipeEditor';
import type { Ingredient, RecipeCostSummary } from '@/src/types/ledger';
import type { ProductFormState, RecipeDraftRow } from '@/src/types/productsCatalog';

const flour: Ingredient = {
  id: 'ing-1',
  ownerId: 'u1',
  name: 'Farinha',
  unit: 'kg',
  packageQuantity: 1,
  packagePriceCents: 600,
  notes: '',
  createdAtMs: 1,
  updatedAtMs: 1,
};

const milk: Ingredient = {
  id: 'ing-2',
  ownerId: 'u1',
  name: 'Leite',
  unit: 'L',
  packageQuantity: 1,
  packagePriceCents: 500,
  notes: '',
  createdAtMs: 2,
  updatedAtMs: 2,
};

const baseForm: ProductFormState = {
  name: 'Bolo',
  sku: '',
  category: 'Bolos',
  unit: 'un',
  priceText: '30,00',
  manualCostText: '',
  recipeYieldText: '1',
  recipeNotes: '',
  recipeCompleted: false,
  active: true,
  showInSales: true,
};

function setupEditor(opts?: {
  ingredients?: Ingredient[];
  initialRows?: RecipeDraftRow[];
  initialForm?: Partial<ProductFormState>;
  liveRecipeSummary?: RecipeCostSummary | null;
}) {
  const setRecipeActionError = vi.fn();
  const ingredients = opts?.ingredients ?? [flour, milk];
  const ingredientsById = new Map(ingredients.map((i) => [i.id, i]));

  const hook = renderHook(() => {
    const [form, setForm] = useState<ProductFormState>({ ...baseForm, ...opts?.initialForm });
    const [recipeRows, setRecipeRows] = useState<RecipeDraftRow[]>(opts?.initialRows ?? []);
    const editor = useProductRecipeEditor({
      ingredients,
      ingredientsById,
      customUnits: [],
      form,
      setForm,
      recipeRows,
      setRecipeRows,
      liveRecipeSummary: opts?.liveRecipeSummary ?? null,
      setRecipeActionError,
    });
    return { form, recipeRows, ...editor };
  });

  return { ...hook, setRecipeActionError };
}

describe('useProductRecipeEditor', () => {
  it('adiciona, altera ingrediente (ajustando unidade incompatível) e remove linhas', () => {
    const { result } = setupEditor({ initialForm: { recipeCompleted: true } });

    act(() => {
      result.current.addRecipeRow();
    });
    expect(result.current.recipeRows).toHaveLength(1);
    expect(result.current.form.recipeCompleted).toBe(false);
    expect(result.current.recipeRows[0].unit).toBe('kg');

    const rowKey = result.current.recipeRows[0].key;
    act(() => {
      result.current.handleChangeRecipeIngredient(rowKey, 'ing-2');
    });
    expect(result.current.recipeRows[0].ingredientId).toBe('ing-2');
    expect(result.current.recipeRows[0].unit).toBe('L');

    act(() => {
      result.current.handleChangeRecipeIngredient(rowKey, 'inexistente');
    });
    expect(result.current.recipeRows[0].ingredientId).toBe('inexistente');

    act(() => {
      result.current.removeRecipeRow(rowKey);
    });
    expect(result.current.recipeRows).toHaveLength(0);
  });

  it('não adiciona linha quando não há ingredientes cadastrados', () => {
    const { result } = setupEditor({ ingredients: [] });
    act(() => {
      result.current.addRecipeRow();
    });
    expect(result.current.recipeRows).toHaveLength(0);
  });

  it('valida pré-condições antes de concluir a receita e conclui quando válida', () => {
    const empty = setupEditor();
    act(() => {
      empty.result.current.handleConcludeRecipe();
    });
    expect(empty.setRecipeActionError).toHaveBeenCalledWith(
      'Adicione pelo menos um ingrediente antes de concluir a receita.'
    );

    const badYield = setupEditor({
      initialRows: [{ key: 'r1', ingredientId: 'ing-1', quantityText: '1', unit: 'kg' }],
      initialForm: { recipeYieldText: '0' },
    });
    act(() => {
      badYield.result.current.handleConcludeRecipe();
    });
    expect(badYield.setRecipeActionError).toHaveBeenCalledWith(
      'Informe um rendimento da receita válido (maior que zero) antes de concluir.'
    );

    const incompatible = setupEditor({
      initialRows: [{ key: 'r1', ingredientId: 'ing-1', quantityText: '1', unit: 'kg' }],
      liveRecipeSummary: {
        hasIncompatibleUnits: true,
      } as RecipeCostSummary,
    });
    act(() => {
      incompatible.result.current.handleConcludeRecipe();
    });
    expect(incompatible.setRecipeActionError).toHaveBeenCalledWith(
      'Corrija as unidades incompatíveis antes de concluir a receita.'
    );

    const valid = setupEditor({
      initialRows: [{ key: 'r1', ingredientId: 'ing-1', quantityText: '0,5', unit: 'kg' }],
    });
    act(() => {
      valid.result.current.handleConcludeRecipe();
    });
    expect(valid.result.current.form.recipeCompleted).toBe(true);
  });
});
