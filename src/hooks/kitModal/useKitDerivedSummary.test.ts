import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useKitDerivedSummary } from '@/src/hooks/kitModal/useKitDerivedSummary';
import type { Ingredient, Product } from '@/src/types/ledger';

const prod1: Product = {
  id: 'p1',
  ownerId: 'u1',
  name: 'Bolo Simples',
  sku: 'BS-1',
  category: 'Bolos',
  unit: 'un',
  unitPriceCents: 2000,
  costPriceCents: 800,
  active: true,
  showInSales: true,
  createdAtMs: 1,
  updatedAtMs: 1,
};

const ing1: Ingredient = {
  id: 'ing_1',
  ownerId: 'u1',
  name: 'Caixa',
  unit: 'un',
  packageQuantity: 10,
  packagePriceCents: 2000,
  notes: '',
  createdAtMs: 1,
  updatedAtMs: 1,
};

describe('useKitDerivedSummary', () => {
  it('calcula preço sugerido, custo combinado com insumo extra e lucro estimado', () => {
    const { result } = renderHook(() =>
      useKitDerivedSummary({
        products: [prod1],
        categories: [],
        customUnits: [],
        ingredients: [ing1],
        editingKit: null,
        productQuery: '',
        priceText: '50,00',
        pricingMode: 'sum',
        rows: [{ key: '1', componentProductId: 'p1', quantityText: '2' }],
        ingredientRows: [{ key: 'i1', ingredientId: 'ing_1', quantityText: '1', unit: 'un' }],
      })
    );

    expect(result.current.liveSummary.unitPriceCents).toBe(4000);
    expect(result.current.liveSummary.costPriceCents).toBe(1800);
    expect(result.current.liveProfitCents).toBe(3200);
  });
});
