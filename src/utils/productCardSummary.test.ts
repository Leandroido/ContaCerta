import { describe, expect, it } from 'vitest';
import { buildProductCardSummary } from '@/src/utils/productCardSummary';
import type { Ingredient, KitItem, Product, RecipeItem } from '@/src/types/ledger';

const baseProduct: Product = {
  id: 'p1', ownerId: 'u1', name: 'Bolo', sku: 'B1', category: 'Doces', unit: 'un',
  unitPriceCents: 2000, costPriceCents: 1000, active: true, showInSales: true, createdAtMs: 1, updatedAtMs: 1,
};

const ing: Ingredient = {
  id: 'i1', ownerId: 'u1', name: 'Farinha Especial', unit: 'kg', packageQuantity: 1,
  packagePriceCents: 800, notes: '', createdAtMs: 1, updatedAtMs: 1,
};

describe('buildProductCardSummary', () => {
  it('calcula lucro e margem unitária e prioriza nome atual do ingrediente na receita', () => {
    const recipes: RecipeItem[] = [{
      id: 'r1', ownerId: 'u1', productId: 'p1', ingredientId: 'i1',
      ingredientNameSnapshot: 'Farinha Antiga', quantity: 0.5, unit: 'kg', createdAtMs: 1, updatedAtMs: 1,
    }];
    const res = buildProductCardSummary({
      product: baseProduct,
      productRecipes: recipes,
      productKitLines: [],
      productsById: new Map([[baseProduct.id, baseProduct]]),
      ingredientsById: new Map([[ing.id, ing]]),
    });
    expect(res.hasCost).toBe(true);
    expect(res.unitProfitCents).toBe(1000);
    expect(res.marginPct).toBe(50);
    expect(res.kitSummaryLabel).toBeNull();
    expect(res.recipeIngredientsList).toEqual(['0,5 kg Farinha Especial']);
  });

  it('monta resumo de kit com componentes e modo de precificação', () => {
    const kit: Product = { ...baseProduct, id: 'k1', isKit: true, kitPricingMode: 'average', costPriceCents: undefined };
    const lines: KitItem[] = [{
      id: 'kl1', ownerId: 'u1', kitProductId: 'k1', componentProductId: 'p1',
      componentProductNameSnapshot: 'Bolo Antigo', componentUnitSnapshot: 'un', quantity: 2, createdAtMs: 1, updatedAtMs: 1,
    }];
    const res = buildProductCardSummary({
      product: kit,
      productRecipes: [],
      productKitLines: lines,
      productsById: new Map([[baseProduct.id, baseProduct]]),
      ingredientsById: new Map(),
    });
    expect(res.hasCost).toBe(false);
    expect(res.unitProfitCents).toBeNull();
    expect(res.kitSummaryLabel).toBeTruthy();
    expect(res.kitComponentsList).toEqual(['2 un Bolo']);
  });
});
