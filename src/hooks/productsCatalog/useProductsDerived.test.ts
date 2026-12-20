import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useProductsDerived } from '@/src/hooks/productsCatalog/useProductsDerived';
import type { Product } from '@/src/types/ledger';
import { EMPTY_PRODUCT_FORM } from '@/src/utils/productsCatalogHelpers';

const products: Product[] = [
  { id: 'p1', ownerId: 'u1', name: 'Pão', sku: 'SKU1', category: 'Padaria', unit: 'un', unitPriceCents: 100, active: true, createdAtMs: 1, updatedAtMs: 1 },
  { id: 'p2', ownerId: 'u1', name: 'Café', sku: 'SKU2', category: 'Bebidas', unit: 'un', unitPriceCents: 500, active: false, createdAtMs: 1, updatedAtMs: 1 },
];

describe('useProductsDerived', () => {
  it('indexa coleções, filtra por status/categoria/busca e calcula custo efetivo do rascunho', () => {
    const { result } = renderHook(() =>
      useProductsDerived({
        products,
        categories: [],
        customUnits: [],
        recipeItems: [],
        kitItems: [],
        form: { ...EMPTY_PRODUCT_FORM, priceText: '10,00', manualCostText: '4,00' },
        recipeRows: [],
        ingredientsById: new Map(),
      })
    );

    expect(result.current.productsById.get('p1')?.name).toBe('Pão');
    expect(result.current.categoryOptions).toEqual(['Bebidas', 'Padaria']);
    expect(result.current.sellingPriceCentsDraft).toBe(1000);
    expect(result.current.effectiveDraftCostCents).toBe(400);

    act(() => result.current.setStatusFilter('active'));
    expect(result.current.filteredProducts.map((p) => p.id)).toEqual(['p1']);

    act(() => {
      result.current.setStatusFilter('all');
      result.current.setCategoryFilter('Bebidas');
    });
    expect(result.current.filteredProducts.map((p) => p.id)).toEqual(['p2']);

    act(() => {
      result.current.setCategoryFilter('all');
      result.current.setSearch('sku1');
    });
    expect(result.current.filteredProducts.map((p) => p.id)).toEqual(['p1']);
  });

  it('indexa recipeItems e kitItems, filtra inativos e prioriza custo calculado da receita', () => {
    const { result } = renderHook(() =>
      useProductsDerived({
        products,
        categories: [],
        customUnits: [],
        recipeItems: [
          {
            id: 'ri1',
            ownerId: 'u1',
            productId: 'p1',
            ingredientId: 'i1',
            ingredientNameSnapshot: 'Farinha',
            quantity: 0.5,
            unit: 'kg',
            createdAtMs: 1,
            updatedAtMs: 1,
          },
        ],
        kitItems: [
          {
            id: 'ki1',
            ownerId: 'u1',
            kitProductId: 'p2',
            componentProductId: 'p1',
            componentProductNameSnapshot: 'Pão',
            componentUnitSnapshot: 'un',
            quantity: 2,
            createdAtMs: 1,
            updatedAtMs: 1,
          },
        ],
        form: { ...EMPTY_PRODUCT_FORM, priceText: '10,00', manualCostText: 'inv', recipeYieldText: '2' },
        recipeRows: [{ key: 'r1', ingredientId: 'i1', quantityText: '1', unit: 'kg' }],
        ingredientsById: new Map([
          [
            'i1',
            {
              id: 'i1',
              ownerId: 'u1',
              name: 'Farinha',
              unit: 'kg',
              packageQuantity: 1,
              packagePriceCents: 600,
              notes: '',
              createdAtMs: 1,
              updatedAtMs: 1,
            },
          ],
        ]),
      })
    );

    expect(result.current.recipeItemsByProductId.get('p1')).toHaveLength(1);
    expect(result.current.kitItemsByKitId.get('p2')).toHaveLength(1);
    expect(result.current.effectiveDraftCostCents).toBe(300);

    act(() => result.current.setStatusFilter('inactive'));
    expect(result.current.filteredProducts.map((p) => p.id)).toEqual(['p2']);

    act(() => result.current.setSearch('inexistente'));
    expect(result.current.filteredProducts).toHaveLength(0);
  });
});
