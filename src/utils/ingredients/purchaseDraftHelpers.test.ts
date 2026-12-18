import { describe, expect, it } from 'vitest';
import {
  buildInitialPurchaseRow,
  buildPurchasePayload,
  computePurchaseLiveTotals,
  formatPurchaseCompletedMessage,
  formatPurchaseQtyText,
  type PurchaseDraftRow,
} from '@/src/utils/ingredients/purchaseDraftHelpers';
import type { Ingredient, RecipeItem } from '@/src/types/ledger';

const flour: Ingredient = {
  id: 'i1', ownerId: 'u1', name: 'Farinha', unit: 'kg', packageQuantity: 1.5,
  packagePriceCents: 1290, notes: '', createdAtMs: 1, updatedAtMs: 1,
};

describe('purchaseDraftHelpers', () => {
  it('formata quantidade, linha inicial e mensagem de conclusão', () => {
    expect(formatPurchaseQtyText(1.5)).toBe('1,5');
    const row = buildInitialPurchaseRow(flour, 0);
    expect(row.ingredientId).toBe('i1');
    expect(row.quantityText).toBe('1,5');
    expect(row.priceText).toBe('12,90');

    expect(
      formatPurchaseCompletedMessage({ updatedIngredientsCount: 1, affectedProductsCount: 2, totalSpentCents: 2500 })
    ).toContain('1 ingrediente atualizado e 2 receitas recalculadas.');
  });

  it('calcula totais em tempo real e valida payload de compra', () => {
    const rows: PurchaseDraftRow[] = [
      { key: 'k1', ingredientId: 'i1', quantityText: '2', unit: 'kg', priceText: '15,00', notes: 'ok' },
    ];
    const recipes: RecipeItem[] = [
      { id: 'r1', ownerId: 'u1', productId: 'p1', ingredientId: 'i1', ingredientNameSnapshot: 'Farinha', quantity: 0.5, unit: 'kg', createdAtMs: 1, updatedAtMs: 1 },
    ];

    expect(computePurchaseLiveTotals(rows, recipes)).toEqual({
      totalCents: 1500, itemsCount: 1, affectedProductsCount: 1,
    });

    const built = buildPurchasePayload(rows, new Map([['i1', flour]]), '', '2026-06-01', 'Fornecedor A');
    expect('payload' in built).toBe(true);
    if ('payload' in built) {
      expect(built.payload.purchaseDate).toBe('2026-06-01');
      expect(built.payload.items[0]).toMatchObject({ ingredientId: 'i1', packageQuantity: 2, packagePriceCents: 1500 });
    }

    expect(buildPurchasePayload([], new Map(), '2026-06-01', '2026-06-01', '')).toEqual({
      error: 'Adicione pelo menos um ingrediente na lista da compra.',
    });
  });
});
