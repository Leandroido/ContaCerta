import { describe, expect, it } from 'vitest';
import type { Ingredient, Product } from '@/src/types/ledger';
import { computeKitPricingSummary } from '@/src/utils/validators/kitPricingCalculator';

const makeProduct = (id: string, unitPriceCents: number, costPriceCents?: number, isKit = false): Product => ({
  id,
  ownerId: 'u1',
  name: id,
  sku: id,
  category: 'Geral',
  unit: 'un',
  unitPriceCents,
  costPriceCents,
  isKit,
  active: true,
  createdAtMs: 1,
  updatedAtMs: 1,
});

const flour: Ingredient = {
  id: 'ing1',
  ownerId: 'u1',
  name: 'Farinha',
  unit: 'g',
  packageQuantity: 1000,
  packagePriceCents: 1000,
  notes: '',
  createdAtMs: 1,
  updatedAtMs: 1,
};

describe('kitPricingCalculator', () => {
  it('calcula soma e média de preço e custo com ingredientes extras', () => {
    const productsById = new Map<string, Product>([
      ['p1', makeProduct('p1', 1000, 400)],
      ['p2', makeProduct('p2', 2000, 600, true)],
    ]);
    const ingredientsById = new Map<string, Ingredient>([['ing1', flour]]);

    const sumResult = computeKitPricingSummary(
      [
        { componentProductId: 'p1', quantity: 2 },
        { componentProductId: 'p2', quantity: 1 },
      ],
      productsById,
      'sum',
      [{ ingredientId: 'ing1', quantity: 100, unit: 'g' }],
      ingredientsById
    );
    expect(sumResult.unitPriceCents).toBe(4000);
    expect(sumResult.productsSumCostCents).toBe(1400);
    expect(sumResult.ingredientsCostCents).toBe(100);
    expect(sumResult.costPriceCents).toBe(1500);
    expect(sumResult.nestedKitsCount).toBe(1);

    const avgResult = computeKitPricingSummary(
      [
        { componentProductId: 'p1', quantity: 1 },
        { componentProductId: 'p2', quantity: 1 },
      ],
      productsById,
      'average'
    );
    expect(avgResult.unitPriceCents).toBe(1500);
    expect(avgResult.costPriceCents).toBe(500);
  });

  it('sinaliza produto ausente e omite custo total quando falta custo em componente', () => {
    const productsById = new Map<string, Product>([['p1', makeProduct('p1', 1000)]]);
    const res = computeKitPricingSummary(
      [
        { componentProductId: 'p1', quantity: 1 },
        { componentProductId: 'missing', quantity: 1 },
      ],
      productsById
    );
    expect(res.missingProductsCount).toBe(1);
    expect(res.allComponentsHaveCost).toBe(false);
    expect(res.costPriceCents).toBeUndefined();
  });
});
