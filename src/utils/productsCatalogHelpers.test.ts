import { describe, expect, it } from 'vitest';
import type { Ingredient, Product, RecipeItem } from '@/src/types/ledger';
import {
  buildProductFormFromKitDraft,
  buildProductFormFromProduct,
  buildRecipeRowsFromExisting,
  formatProductQtyText,
  parseRecipePayloadFromRows,
} from '@/src/utils/productsCatalogHelpers';

const baseProduct: Product = {
  id: 'prod_1',
  ownerId: 'uid_1',
  name: 'Bolo Caseiro',
  sku: 'BOL-01',
  category: 'Bolos',
  unit: 'un',
  unitPriceCents: 2500,
  costPriceCents: 900,
  recipeYield: 2.5,
  recipeNotes: 'Forno médio',
  recipeCompleted: true,
  active: true,
  showInSales: false,
  createdAtMs: 10,
  updatedAtMs: 10,
};

const sampleRecipeItem: RecipeItem = {
  id: 'ri_1',
  ownerId: 'uid_1',
  productId: 'prod_1',
  ingredientId: 'ing_1',
  ingredientNameSnapshot: 'Farinha',
  quantity: 0.5,
  unit: 'kg',
  createdAtMs: 10,
  updatedAtMs: 10,
};

const sampleIngredient: Ingredient = {
  id: 'ing_1',
  ownerId: 'uid_1',
  name: 'Farinha',
  unit: 'kg',
  packageQuantity: 1,
  packagePriceCents: 600,
  notes: '',
  createdAtMs: 10,
  updatedAtMs: 10,
};

describe('productsCatalogHelpers', () => {
  it('formats quantities and builds product form with or without existing recipe', () => {
    expect(formatProductQtyText(1.5)).toBe('1,5');

    const withNoRecipe = buildProductFormFromProduct(baseProduct, [], 'Cópia');
    expect(withNoRecipe).toMatchObject({
      name: 'Cópia',
      priceText: '25,00',
      manualCostText: '9,00',
      recipeYieldText: '2,5',
      recipeCompleted: false,
      showInSales: false,
    });

    const withRecipe = buildProductFormFromProduct(baseProduct, [sampleRecipeItem]);
    expect(withRecipe.manualCostText).toBe('');
    expect(withRecipe.recipeCompleted).toBe(true);
  });

  it('builds recipe draft rows and converts kit drafts', () => {
    const rows = buildRecipeRowsFromExisting([sampleRecipeItem], 'edit');
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      ingredientId: 'ing_1',
      quantityText: '0,5',
      unit: 'kg',
    });

    const form = buildProductFormFromKitDraft({
      kit: baseProduct,
      name: 'Kit Convertido',
      sku: 'KIT-1',
      category: 'Kits',
      unit: '',
      priceText: '40,00',
      active: true,
      showInSales: true,
      ingredientItems: [],
    });
    expect(form).toMatchObject({
      name: 'Kit Convertido',
      unit: 'un',
      priceText: '40,00',
      recipeYieldText: '1',
      recipeCompleted: false,
    });
  });

  it('validates and parses recipe draft rows returning clear error messages on invalid lines', () => {
    const byId = new Map([[sampleIngredient.id, sampleIngredient]]);

    expect(
      parseRecipePayloadFromRows(
        [{ key: '1', ingredientId: '', quantityText: '1', unit: 'kg' }],
        byId,
        ' antes de concluir'
      )
    ).toEqual({ ok: false, error: 'Selecione um ingrediente em todas as linhas antes de concluir.' });

    expect(
      parseRecipePayloadFromRows(
        [{ key: '1', ingredientId: 'ing_1', quantityText: '0', unit: 'kg' }],
        byId
      )
    ).toEqual({ ok: false, error: 'Informe uma quantidade válida para "Farinha".' });

    expect(
      parseRecipePayloadFromRows(
        [{ key: '1', ingredientId: 'ing_1', quantityText: '1,25', unit: 'kg' }],
        byId
      )
    ).toEqual({ ok: true, lines: [{ ingredientId: 'ing_1', quantity: 1.25, unit: 'kg' }] });
  });
});
