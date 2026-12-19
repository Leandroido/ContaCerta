import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { LedgerSessionCtx } from '@/src/services/ledgerService';

const productMocks = {
  createProductRecord: vi.fn(),
  updateProductRecord: vi.fn(),
  saveProductWithRecipeRecord: vi.fn(),
  saveProductWithKitRecord: vi.fn(),
  deleteIngredientRecord: vi.fn(),
  deleteProductRecord: vi.fn(),
  toggleProductActiveRecord: vi.fn(),
  toggleProductShowInSalesRecord: vi.fn(),
  createIngredientRecord: vi.fn(),
  createIngredientsBatchRecords: vi.fn(),
  updateIngredientRecord: vi.fn(),
  registerIngredientsPurchaseRecord: vi.fn(),
};

vi.mock('@/src/services/ledgerService', async () => {
  const actual = await vi.importActual<typeof import('@/src/services/ledgerService')>('@/src/services/ledgerService');
  return {
    ...actual,
    createProductRecord: (...args: unknown[]) => productMocks.createProductRecord(...args),
    updateProductRecord: (...args: unknown[]) => productMocks.updateProductRecord(...args),
    saveProductWithRecipeRecord: (...args: unknown[]) => productMocks.saveProductWithRecipeRecord(...args),
    saveProductWithKitRecord: (...args: unknown[]) => productMocks.saveProductWithKitRecord(...args),
    deleteIngredientRecord: (...args: unknown[]) => productMocks.deleteIngredientRecord(...args),
    deleteProductRecord: (...args: unknown[]) => productMocks.deleteProductRecord(...args),
    toggleProductActiveRecord: (...args: unknown[]) => productMocks.toggleProductActiveRecord(...args),
    toggleProductShowInSalesRecord: (...args: unknown[]) => productMocks.toggleProductShowInSalesRecord(...args),
    createIngredientRecord: (...args: unknown[]) => productMocks.createIngredientRecord(...args),
    createIngredientsBatchRecords: (...args: unknown[]) => productMocks.createIngredientsBatchRecords(...args),
    updateIngredientRecord: (...args: unknown[]) => productMocks.updateIngredientRecord(...args),
    registerIngredientsPurchaseRecord: (...args: unknown[]) => productMocks.registerIngredientsPurchaseRecord(...args),
  };
});

import { useLedgerProductMutations } from '@/src/hooks/ledgerData/useLedgerProductMutations';
import type { Product } from '@/src/types/ledger';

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

  it('delega mutações de atualização, receita, kit, visibilidade, exclusão e compra de insumos', async () => {
    const ctx = makeSessionCtx();
    const loadedIds = { current: new Set<string>() };
    const product: Product = {
      id: 'p1',
      ownerId: 'u1',
      name: 'Bolo',
      sku: 'B1',
      category: 'Bolos',
      unit: 'un',
      unitPriceCents: 1000,
      active: true,
      showInSales: true,
      createdAtMs: 1,
      updatedAtMs: 1,
    };
    const productInput = {
      name: 'Bolo',
      sku: 'B1',
      category: 'Bolos',
      unit: 'un',
      unitPriceCents: 1000,
      active: true,
    };
    const ingredientInput = {
      name: 'Farinha',
      unit: 'kg',
      packageQuantity: 1,
      packagePriceCents: 600,
      notes: '',
    };

    productMocks.saveProductWithRecipeRecord.mockResolvedValueOnce('rec_1');
    productMocks.saveProductWithKitRecord.mockResolvedValueOnce('kit_1');
    productMocks.updateProductRecord.mockResolvedValueOnce(undefined);
    productMocks.toggleProductActiveRecord.mockResolvedValueOnce(undefined);
    productMocks.toggleProductShowInSalesRecord.mockResolvedValueOnce(undefined);
    productMocks.deleteProductRecord.mockResolvedValueOnce(undefined);
    productMocks.createIngredientRecord.mockResolvedValueOnce('ing_1');
    productMocks.createIngredientsBatchRecords.mockResolvedValueOnce(['ing_1']);
    productMocks.updateIngredientRecord.mockResolvedValueOnce(undefined);
    productMocks.registerIngredientsPurchaseRecord.mockResolvedValueOnce(undefined);

    const { result } = renderHook(() => useLedgerProductMutations(() => ctx, loadedIds));

    await result.current.updateProduct('p1', productInput);
    expect(productMocks.updateProductRecord).toHaveBeenCalledWith(ctx, 'p1', productInput);

    await expect(
      result.current.saveProductWithRecipe({
        product: productInput,
        recipeItems: [],
        recipeYield: 1,
      })
    ).resolves.toBe('rec_1');

    await expect(
      result.current.saveProductWithKit({
        name: 'Kit',
        sku: 'K1',
        category: 'Kits',
        unit: 'un',
        unitPriceCents: 2000,
        active: true,
        pricingMode: 'sum',
        items: [],
      })
    ).resolves.toBe('kit_1');

    await result.current.toggleProductActive(product);
    expect(productMocks.toggleProductActiveRecord).toHaveBeenCalledWith('ws_1', product);

    await result.current.toggleProductShowInSales(product);
    expect(productMocks.toggleProductShowInSalesRecord).toHaveBeenCalledWith(ctx, product);

    await result.current.deleteProduct('p1');
    expect(productMocks.deleteProductRecord).toHaveBeenCalledWith(ctx, 'p1');

    await result.current.createIngredient(ingredientInput);
    await result.current.createIngredientsBatch([ingredientInput]);
    await result.current.updateIngredient('ing_1', ingredientInput, { forceLogHistory: true });
    expect(productMocks.updateIngredientRecord).toHaveBeenCalledWith(ctx, 'ing_1', ingredientInput, { forceLogHistory: true });

    await result.current.deleteIngredient('ing_uncached');
    expect(productMocks.deleteIngredientRecord).toHaveBeenCalledWith(ctx, 'ing_uncached', false);

    await result.current.registerIngredientsPurchase({
      purchaseDate: '2026-03-01',
      supplierOrNotes: 'Fornecedor',
      items: [],
    });
    expect(productMocks.registerIngredientsPurchaseRecord).toHaveBeenCalledTimes(1);
  });
});
