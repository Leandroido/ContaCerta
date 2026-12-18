import { describe, expect, it } from 'vitest';
import { validateBulkIngredientPurchase } from '@/src/utils/ingredients/ingredientPurchaseValidation';
import type { Ingredient, RecipeItem } from '@/src/types/ledger';

describe('ingredientPurchaseValidation', () => {
  const ing = { id: 'i1', name: 'Farinha', unit: 'kg' } as Ingredient;
  const map = new Map([['i1', ing]]);

  it('valida compra correta e calcula total em centavos', () => {
    const res = validateBulkIngredientPurchase(
      {
        purchaseDate: '2026-04-10',
        supplierOrNotes: 'Atacadão',
        items: [{ ingredientId: 'i1', packageQuantity: 2, unit: 'kg', packagePriceCents: 1800, notes: 'Saco' }],
      },
      map,
      []
    );
    expect(res.valid).toBe(true);
    expect(res.totalSpentCents).toBe(1800);
    expect(res.normalizedLines[0].historyNotes).toBe('Compra (Atacadão) — Saco');
  });

  it('rejeita data inválida, lista vazia, duplicidade e unidade incompatível com receita', () => {
    const empty = validateBulkIngredientPurchase(
      { purchaseDate: 'invalida', supplierOrNotes: '', items: [] },
      map,
      []
    );
    expect(empty.valid).toBe(false);
    expect(empty.errors.length).toBeGreaterThanOrEqual(2);

    const incompatible = validateBulkIngredientPurchase(
      {
        purchaseDate: '2026-04-10',
        supplierOrNotes: '',
        items: [
          { ingredientId: 'i1', packageQuantity: 1, unit: 'lt', packagePriceCents: 500 },
          { ingredientId: 'i1', packageQuantity: 1, unit: 'kg', packagePriceCents: 500 },
        ],
      },
      map,
      [{ id: 'r1', ingredientId: 'i1', unit: 'g' } as RecipeItem]
    );
    expect(incompatible.valid).toBe(false);
    expect(incompatible.errors.some((e) => e.includes('compatível'))).toBe(true);
    expect(incompatible.errors.some((e) => e.includes('mais de uma vez'))).toBe(true);
  });
});
