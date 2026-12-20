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

  it('rejeita excesso de linhas, ingrediente ausente, unidade inválida, quantidade e valor inválidos', () => {
    const tooMany = Array.from({ length: 61 }, () => ({
      ingredientId: 'i1',
      packageQuantity: 1,
      unit: 'kg' as const,
      packagePriceCents: 100,
    }));
    const limitRes = validateBulkIngredientPurchase(
      { purchaseDate: '2026-04-10', supplierOrNotes: '', items: tooMany },
      map,
      []
    );
    expect(limitRes.valid).toBe(false);
    expect(limitRes.errors.some((e) => e.includes('máximo 60'))).toBe(true);

    const invalidLines = validateBulkIngredientPurchase(
      {
        purchaseDate: '2026-04-10',
        supplierOrNotes: '',
        items: [
          { ingredientId: 'missing', packageQuantity: 1, unit: 'kg', packagePriceCents: 100 },
          { ingredientId: 'i1', packageQuantity: 1, unit: ' ' as 'kg', packagePriceCents: 100 },
        ],
      },
      map,
      []
    );
    expect(invalidLines.errors.some((e) => e.includes('ingrediente válido'))).toBe(true);
    expect(invalidLines.errors.some((e) => e.includes('unidade de medida inválida'))).toBe(true);

    const badQty = validateBulkIngredientPurchase(
      {
        purchaseDate: '2026-04-10',
        supplierOrNotes: '',
        items: [{ ingredientId: 'i1', packageQuantity: 0, unit: 'kg', packagePriceCents: 100 }],
      },
      map,
      []
    );
    expect(badQty.errors.some((e) => e.includes('quantidade comprada inválida'))).toBe(true);

    const badPrice = validateBulkIngredientPurchase(
      {
        purchaseDate: '2026-04-10',
        supplierOrNotes: '',
        items: [{ ingredientId: 'i1', packageQuantity: 1, unit: 'kg', packagePriceCents: -1 }],
      },
      map,
      []
    );
    expect(badPrice.errors.some((e) => e.includes('valor pago inválido'))).toBe(true);
  });
});
