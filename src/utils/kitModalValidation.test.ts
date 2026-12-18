import { describe, expect, it } from 'vitest';
import type { Ingredient, Product } from '@/src/types/ledger';
import { validateAndBuildKitPayload } from '@/src/utils/kitModalValidation';

const sampleProduct: Product = {
  id: 'p1',
  ownerId: 'u1',
  name: 'Brigadeiro',
  sku: 'B1',
  category: 'Doces',
  unit: 'un',
  unitPriceCents: 500,
  active: true,
  showInSales: true,
  createdAtMs: 1000,
  updatedAtMs: 1000,
};

const sampleIngredient: Ingredient = {
  id: 'ing_1',
  ownerId: 'u1',
  name: 'Caixa Kraft',
  unit: 'un',
  packageQuantity: 10,
  packagePriceCents: 2000,
  notes: '',
  createdAtMs: 1000,
  updatedAtMs: 1000,
};

describe('kitModalValidation', () => {
  const productsById = new Map([[sampleProduct.id, sampleProduct]]);
  const ingredientsById = new Map([[sampleIngredient.id, sampleIngredient]]);

  it('rejeita nome vazio, preço inválido, quantidade inválida e unidades incompatíveis', () => {
    expect(
      validateAndBuildKitPayload({
        name: '  ',
        priceText: '20,00',
        rows: [{ key: '1', componentProductId: 'p1', quantityText: '2' }],
        ingredientRows: [],
        productsById,
        ingredientsById,
        kitItems: [],
        customUnits: [],
        hasIncompatibleIngredientUnits: false,
      })
    ).toEqual({ ok: false, error: 'Informe o nome do kit.' });

    expect(
      validateAndBuildKitPayload({
        name: 'Kit Doce',
        priceText: 'abc',
        rows: [{ key: '1', componentProductId: 'p1', quantityText: '2' }],
        ingredientRows: [],
        productsById,
        ingredientsById,
        kitItems: [],
        customUnits: [],
        hasIncompatibleIngredientUnits: false,
      })
    ).toEqual({ ok: false, error: 'Informe um preço de venda válido (pode ser R$ 0,00).' });

    expect(
      validateAndBuildKitPayload({
        name: 'Kit Doce',
        priceText: '25,00',
        rows: [{ key: '1', componentProductId: 'p1', quantityText: '2' }],
        ingredientRows: [{ key: 'i1', ingredientId: 'ing_1', quantityText: '1', unit: 'kg' }],
        productsById,
        ingredientsById,
        kitItems: [],
        customUnits: [],
        hasIncompatibleIngredientUnits: true,
      }).ok
    ).toBe(false);
  });

  it('retorna payload validado quando kit e insumos extras estão corretos', () => {
    const res = validateAndBuildKitPayload({
      name: 'Kit Doce',
      priceText: '25,00',
      rows: [{ key: '1', componentProductId: 'p1', quantityText: '4' }],
      ingredientRows: [{ key: 'i1', ingredientId: 'ing_1', quantityText: '1', unit: 'un' }],
      productsById,
      ingredientsById,
      kitItems: [],
      customUnits: [],
      hasIncompatibleIngredientUnits: false,
    });

    expect(res).toEqual({
      ok: true,
      unitPriceCents: 2500,
      items: [{ componentProductId: 'p1', quantity: 4 }],
      ingredientItems: [{ ingredientId: 'ing_1', quantity: 1, unit: 'un' }],
    });
  });
});
