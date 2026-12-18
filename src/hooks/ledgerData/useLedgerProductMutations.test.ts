import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { LedgerSessionCtx } from '@/src/services/ledgerService';

const productMocks = {
  createProductRecord: vi.fn(),
  saveProductWithRecipeRecord: vi.fn(),
  saveProductWithKitRecord: vi.fn(),
  deleteIngredientRecord: vi.fn(),
  toggleProductActiveRecord: vi.fn(),
};

vi.mock('@/src/services/ledgerService', async () => {
  const actual = await vi.importActual<typeof import('@/src/services/ledgerService')>('@/src/services/ledgerService');
  return {
    ...actual,
    createProductRecord: (...args: unknown[]) => productMocks.createProductRecord(...args),
    saveProductWithRecipeRecord: (...args: unknown[]) => productMocks.saveProductWithRecipeRecord(...args),
    saveProductWithKitRecord: (...args: unknown[]) => productMocks.saveProductWithKitRecord(...args),
    deleteIngredientRecord: (...args: unknown[]) => productMocks.deleteIngredientRecord(...args),
    toggleProductActiveRecord: (...args: unknown[]) => productMocks.toggleProductActiveRecord(...args),
  };
});

import { useLedgerProductMutations } from '@/src/hooks/ledgerData/useLedgerProductMutations';

function makeSessionCtx(): LedgerSessionCtx {
  return {
    uid: 'u1',
    workspaceId: 'ws_1',
    maps: {
      products: new Map(),
      categories: new Map(),
      customUnits: new Map(),
      paymentMethods: new Map(),
      ingredients: new Map(),
      ingredientPriceHistory: new Map(),
      recipeItems: new Map(),
      kitItems: new Map(),
      customers: new Map(),
      sales: new Map(),
      saleItems: new Map(),
      payments: new Map(),
    },
    emitters: {
      products: vi.fn(),
      categories: vi.fn(),
      customUnits: vi.fn(),
      paymentMethods: vi.fn(),
      ingredients: vi.fn(),
      ingredientPriceHistory: vi.fn(),
      recipeItems: vi.fn(),
      kitItems: vi.fn(),
      customers: vi.fn(),
      sales: vi.fn(),
      saleItems: vi.fn(),
      payments: vi.fn(),
    },
  };
}

describe('useLedgerProductMutations', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('deduplica criação simultânea de produto e repassa cache de histórico na exclusão de insumo', async () => {
    const ctx = makeSessionCtx();
    const loadedIds = { current: new Set(['ing_cached']) };

    let resolveCreate!: (id: string) => void;
    productMocks.createProductRecord.mockImplementation(
      () =>
        new Promise<string>((resolve) => {
          resolveCreate = resolve;
        })
    );
    productMocks.deleteIngredientRecord.mockResolvedValueOnce(undefined);

    const { result } = renderHook(() => useLedgerProductMutations(() => ctx, loadedIds));

    const input = {
      name: 'Bolo Gelado',
      sku: 'BG-1',
      category: 'Bolos',
      unit: 'un',
      unitPriceCents: 1200,
      active: true,
    };

    const p1 = result.current.createProduct(input);
    const p2 = result.current.createProduct(input);
    expect(productMocks.createProductRecord).toHaveBeenCalledTimes(1);

    resolveCreate('prod_1');
    await expect(Promise.all([p1, p2])).resolves.toEqual(['prod_1', 'prod_1']);

    await result.current.deleteIngredient('ing_cached');
    expect(productMocks.deleteIngredientRecord).toHaveBeenCalledWith(ctx, 'ing_cached', true);
  });
});
