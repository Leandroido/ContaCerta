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
});
