import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useKitLineActions } from '@/src/hooks/kitModal/useKitLineActions';
import type { KitDraftRow, KitIngredientDraftRow } from '@/src/types/kitModalForm';
import type { Ingredient, KitItem, Product } from '@/src/types/ledger';

const editingKit: Product = {
  id: 'kit_a',
  ownerId: 'u1',
  name: 'Kit A',
  sku: '',
  category: 'Kits',
  unit: 'kit',
  unitPriceCents: 2000,
  isKit: true,
  active: true,
  showInSales: true,
  createdAtMs: 1,
  updatedAtMs: 1,
};

const ingKg: Ingredient = {
  id: 'ing_1',
  ownerId: 'u1',
  name: 'Açúcar',
  unit: 'kg',
  packageQuantity: 1,
  packagePriceCents: 500,
  notes: '',
  createdAtMs: 1,
  updatedAtMs: 1,
};

const ingUn: Ingredient = {
  id: 'ing_2',
  ownerId: 'u1',
  name: 'Embalagem',
  unit: 'un',
  packageQuantity: 10,
  packagePriceCents: 1000,
  notes: '',
  createdAtMs: 1,
  updatedAtMs: 1,
};

describe('useKitLineActions', () => {
  it('bloqueia ciclos entre kits, adiciona/remove produtos e ajusta unidade compatível ao trocar insumo', () => {
    let rows: KitDraftRow[] = [];
    let ingRows: KitIngredientDraftRow[] = [{ key: 'r1', ingredientId: 'ing_1', quantityText: '1', unit: 'g' }];
    const setRows = vi.fn((u) => {
      rows = typeof u === 'function' ? u(rows) : u;
    });
    const setIngredientRows = vi.fn((u) => {
      ingRows = typeof u === 'function' ? u(ingRows) : u;
    });
    const setFormError = vi.fn();

    const kitItems: KitItem[] = [
      {
        id: 'ki_cycle',
        ownerId: 'u1',
        kitProductId: 'kit_b',
        componentProductId: 'kit_a',
        componentProductNameSnapshot: 'Kit A',
        componentUnitSnapshot: 'kit',
        quantity: 1,
        createdAtMs: 1,
        updatedAtMs: 1,
      },
    ];

    const { result } = renderHook(() =>
      useKitLineActions({
        editingKit,
        kitItems,
        ingredients: [ingKg, ingUn],
        ingredientsById: new Map([
          [ingKg.id, ingKg],
          [ingUn.id, ingUn],
        ]),
        customUnits: [],
        selectedProductIds: new Set(),
        setRows,
        setIngredientRows,
        setFormError,
      })
    );

    act(() => result.current.addComponentProduct('kit_b'));
    expect(setFormError).toHaveBeenCalledWith('Este kit criaria uma referência circular com o item atual.');
    expect(rows).toHaveLength(0);

    act(() => result.current.addComponentProduct('prod_1'));
    expect(rows).toHaveLength(1);

    act(() => result.current.handleChangeKitIngredient('r1', 'ing_2'));
    expect(ingRows[0].unit).toBe('un');

    act(() => result.current.removeRow(rows[0].key));
    expect(rows).toHaveLength(0);
  });
});
