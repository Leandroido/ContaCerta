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

  it('cobre rascunho vazio, validações por item e pluralização das mensagens de conclusão', () => {
    const emptyRow = buildInitialPurchaseRow(undefined, 2);
    expect(emptyRow).toMatchObject({ ingredientId: '', quantityText: '1', unit: 'kg', priceText: '' });

    const invalidTotals = computePurchaseLiveTotals(
      [{ key: 'k0', ingredientId: '', quantityText: '1', unit: 'kg', priceText: 'invalido', notes: '' }],
      [{ id: 'r1', ownerId: 'u1', productId: 'p1', ingredientId: 'i1', ingredientNameSnapshot: 'Farinha', quantity: 0.5, unit: 'kg', createdAtMs: 1, updatedAtMs: 1 }]
    );
    expect(invalidTotals).toEqual({ totalCents: 0, itemsCount: 1, affectedProductsCount: 0 });

    const map = new Map([['i1', flour]]);
    expect(
      buildPurchasePayload([{ key: '1', ingredientId: 'missing', quantityText: '1', unit: 'kg', priceText: '10,00', notes: '' }], map, '2026-06-05', '2026-06-01', '')
    ).toEqual({ error: 'Item 1: selecione um ingrediente.' });
    expect(
      buildPurchasePayload([{ key: '1', ingredientId: 'i1', quantityText: '0', unit: 'kg', priceText: '10,00', notes: '' }], map, '2026-06-05', '2026-06-01', '')
    ).toEqual({ error: 'Informe uma quantidade válida para "Farinha".' });
    expect(
      buildPurchasePayload([{ key: '1', ingredientId: 'i1', quantityText: '1', unit: 'kg', priceText: 'abc', notes: '' }], map, '2026-06-05', '2026-06-01', '')
    ).toEqual({ error: 'Informe o valor pago para "Farinha".' });

    const explicitDate = buildPurchasePayload(
      [{ key: '1', ingredientId: 'i1', quantityText: '1', unit: 'kg', priceText: '10,00', notes: '' }],
      map, '2026-06-05', '2026-06-01', ''
    );
    expect('payload' in explicitDate && explicitDate.payload.purchaseDate).toBe('2026-06-05');

    expect(
      formatPurchaseCompletedMessage({ updatedIngredientsCount: 2, affectedProductsCount: 0, totalSpentCents: 1000 })
    ).toContain('2 ingredientes atualizados.');
    expect(
      formatPurchaseCompletedMessage({ updatedIngredientsCount: 2, affectedProductsCount: 1, totalSpentCents: 1000 })
    ).toContain('2 ingredientes atualizados e 1 receita recalculada.');
  });
});
