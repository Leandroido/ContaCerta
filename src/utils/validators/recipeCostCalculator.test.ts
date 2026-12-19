import { describe, expect, it } from 'vitest';
import type { Ingredient } from '@/src/types/ledger';
import {
  computeIngredientLineCost,
  computeRecipeCostSummary,
} from '@/src/utils/validators/recipeCostCalculator';

function makeIngredient(overrides: Partial<Ingredient> = {}): Ingredient {
  return {
    id: 'ing_farinha',
    ownerId: 'uid_1',
    name: 'Farinha',
    unit: 'kg',
    packageQuantity: 1,
    packagePriceCents: 1000,
    notes: '',
    createdAtMs: 10,
    updatedAtMs: 10,
    ...overrides,
  };
}

describe('recipeCostCalculator', () => {
  it('handles invalid quantities, package sizes and incompatible units gracefully', () => {
    const ing = makeIngredient();

    expect(computeIngredientLineCost(0, 'g', ing)).toEqual({
      compatible: true,
      exactCents: 0,
      roundedCents: 0,
    });
    expect(computeIngredientLineCost(100, 'ml', { ...ing, packageQuantity: 0 })).toEqual({
      compatible: false,
      exactCents: 0,
      roundedCents: 0,
    });
    expect(computeIngredientLineCost(100, 'ml', ing)).toEqual({
      compatible: false,
      exactCents: 0,
      roundedCents: 0,
    });
  });

  it('computes proportional cents across standard and custom unit conversions', () => {
    const flour = makeIngredient({ unit: 'kg', packageQuantity: 1, packagePriceCents: 1000 });
    expect(computeIngredientLineCost(250, 'g', flour)).toEqual({
      compatible: true,
      exactCents: 250,
      roundedCents: 250,
    });

    const egg = makeIngredient({ id: 'ing_ovo', unit: 'un', packageQuantity: 12, packagePriceCents: 1200 });
    expect(
      computeIngredientLineCost(1, 'cx', egg, [
        { code: 'cx', conversionBaseUnit: 'un', conversionQuantity: 6 },
      ])
    ).toEqual({
      compatible: true,
      exactCents: 600,
      roundedCents: 600,
    });
  });

  it('consolidates recipe summary with missing ingredients, incompatible lines and safe yield fallback', () => {
    const flour = makeIngredient();
    const byId = new Map([[flour.id, flour]]);

    const summary = computeRecipeCostSummary(
      [
        { ingredientId: 'ing_farinha', quantity: 500, unit: 'g' },
        { ingredientId: 'ing_farinha', quantity: 50, unit: 'ml' },
        { ingredientId: 'ing_missing', quantity: 1, unit: 'un' },
      ],
      byId,
      0
    );

    expect(summary.batchCostCents).toBe(500);
    expect(summary.unitCostCents).toBe(500);
    expect(summary.recipeYield).toBe(1);
    expect(summary.hasIncompatibleUnits).toBe(true);
    expect(summary.missingIngredientsCount).toBe(1);
    expect(summary.lines[2]).toMatchObject({
      ingredientId: 'ing_missing',
      missingIngredient: true,
      compatible: false,
    });
  });
});
