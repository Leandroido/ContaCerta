import { describe, expect, it } from 'vitest';
import type { Ingredient } from '@/src/types/ledger';
import { BLUEPRINT_LIMITS } from '@/src/utils/constants';
import { validateRecipeLines } from '@/src/utils/validators/recipeValidators';

function makeIngredient(overrides: Partial<Ingredient> = {}): Ingredient {
  return {
    id: 'ing_farinha',
    ownerId: 'uid_1',
    name: 'Farinha de Trigo',
    unit: 'kg',
    packageQuantity: 1,
    packagePriceCents: 600,
    notes: '',
    createdAtMs: 100,
    updatedAtMs: 100,
    ...overrides,
  };
}

describe('recipeValidators', () => {
  it('validates compatible standard and custom units on valid recipes', () => {
    const ing = makeIngredient();
    const byId = new Map([[ing.id, ing]]);

    expect(
      validateRecipeLines([{ ingredientId: 'ing_farinha', quantity: 500, unit: 'g' }], byId, 10)
    ).toEqual({ valid: true, errors: [] });

    const egg = makeIngredient({ id: 'ing_ovo', name: 'Ovo', unit: 'un' });
    byId.set(egg.id, egg);
    expect(
      validateRecipeLines(
        [{ ingredientId: 'ing_ovo', quantity: 1, unit: 'cx' }],
        byId,
        12,
        [{ code: 'cx', conversionBaseUnit: 'un', conversionQuantity: 12 }]
      )
    ).toEqual({ valid: true, errors: [] });
  });

  it('rejects invalid recipeYield, max items exceeded, invalid IDs and missing ingredients', () => {
    const ing = makeIngredient();
    const byId = new Map([[ing.id, ing]]);

    expect(validateRecipeLines([], byId, 0).errors).toContain(
      'Informe um rendimento da receita maior que zero.'
    );

    const tooMany = Array.from({ length: BLUEPRINT_LIMITS.RECIPE_MAX_ITEMS + 1 }, () => ({
      ingredientId: 'ing_farinha',
      quantity: 10,
      unit: 'g',
    }));
    expect(validateRecipeLines(tooMany, byId, 1).errors).toContain(
      `Máximo de ${BLUEPRINT_LIMITS.RECIPE_MAX_ITEMS} ingredientes por receita.`
    );

    expect(
      validateRecipeLines([{ ingredientId: 'id invalido!', quantity: 10, unit: 'g' }], byId, 1).errors
    ).toContain('Selecione um ingrediente válido em todas as linhas da receita.');

    expect(
      validateRecipeLines([{ ingredientId: 'ing_inexistente', quantity: 10, unit: 'g' }], byId, 1).errors
    ).toContain('Um dos ingredientes selecionados na receita não foi encontrado.');
  });

  it('rejects invalid quantity, invalid measure unit and incompatible units', () => {
    const ing = makeIngredient({ unit: 'kg', name: 'Farinha de Trigo' });
    const byId = new Map([[ing.id, ing]]);

    expect(
      validateRecipeLines([{ ingredientId: 'ing_farinha', quantity: 0, unit: 'g' }], byId, 1).errors
    ).toContain('Informe uma quantidade válida para "Farinha de Trigo".');

    expect(
      validateRecipeLines([{ ingredientId: 'ing_farinha', quantity: 100, unit: 'un invalida' }], byId, 1).errors
    ).toContain('Unidade inválida para "Farinha de Trigo".');

    expect(
      validateRecipeLines([{ ingredientId: 'ing_farinha', quantity: 100, unit: 'ml' }], byId, 1).errors
    ).toContain('A unidade "ml" não é compatível com "kg" do ingrediente "Farinha de Trigo".');
  });
});
