import { describe, expect, it, vi } from 'vitest';
import type { CustomUnit, Product } from '@/src/types/ledger';

vi.mock('firebase/firestore', () => ({
  deleteField: vi.fn(() => '__DELETE__'),
}));

import {
  toCategoryPayload,
  toCustomUnitPayload,
  toIngredientPayload,
  toIngredientPriceHistoryPayload,
  toKitItemPayload,
  toPaymentMethodPayload,
  toProductPayload,
  toRecipeItemPayload,
} from './restorePayloadsCatalog';

describe('restorePayloadsCatalog', () => {
  it('remove campos opcionais via deleteField quando atualiza produto sem esses atributos e preserva quando presentes', () => {
    const product: Product = {
      id: 'p-1',
      ownerId: 'ws-1',
      sku: 'P01',
      name: 'Bolo Simples',
      category: 'Doces',
      unit: 'un',
      unitPriceCents: 1500,
      active: true,
      showInSales: true,
      createdAtMs: 1,
      updatedAtMs: 1,
    };

    const payload = toProductPayload(product, true);
    expect(payload.name).toBe('Bolo Simples');
    expect(payload.costPriceCents).toBe('__DELETE__');
    expect(payload.isKit).toBe('__DELETE__');

    const withOpts = toProductPayload(
      { ...product, costPriceCents: 700, recipeYield: 2, recipeNotes: 'Assar', recipeCompleted: true, isKit: false, kitPricingMode: 'sum' },
      true
    );
    expect(withOpts.costPriceCents).toBe(700);
    expect(withOpts.kitPricingMode).toBe('sum');
  });

  it('limpa ou preserva conversão de unidade personalizada conforme campos informados', () => {
    const unit: CustomUnit = {
      id: 'cu-1',
      ownerId: 'ws-1',
      code: 'bdj',
      label: 'Bandeja',
      createdAtMs: 1,
      updatedAtMs: 1,
    };

    expect(toCustomUnitPayload(unit, true)).toEqual({
      code: 'bdj',
      label: 'Bandeja',
      conversionQuantity: '__DELETE__',
      conversionBaseUnit: '__DELETE__',
    });

    expect(
      toCustomUnitPayload({ ...unit, conversionQuantity: 12, conversionBaseUnit: 'un' }, false)
    ).toEqual({
      code: 'bdj',
      label: 'Bandeja',
      conversionQuantity: 12,
      conversionBaseUnit: 'un',
    });
  });

  it('converte payloads de categoria, forma de pagamento, ingrediente, receita, kit e histórico', () => {
    expect(toCategoryPayload({ id: 'c', ownerId: 'w', name: 'Bolos', createdAtMs: 1, updatedAtMs: 1 })).toEqual({
      name: 'Bolos',
    });
    expect(
      toPaymentMethodPayload({ id: 'pm', ownerId: 'w', code: 'pix', label: 'Pix', active: true, createdAtMs: 1, updatedAtMs: 1 })
    ).toEqual({ code: 'pix', label: 'Pix', active: true });
    expect(
      toIngredientPayload({ id: 'i', ownerId: 'w', name: 'Sal', unit: 'kg', packageQuantity: 1, packagePriceCents: 300, notes: '', createdAtMs: 1, updatedAtMs: 1 })
    ).toEqual({ name: 'Sal', unit: 'kg', packageQuantity: 1, packagePriceCents: 300, notes: '' });
    expect(
      toRecipeItemPayload({ id: 'r', ownerId: 'w', productId: 'p', ingredientId: 'i', ingredientNameSnapshot: 'Sal', quantity: 10, unit: 'g', createdAtMs: 1, updatedAtMs: 1 })
    ).toEqual({ productId: 'p', ingredientId: 'i', ingredientNameSnapshot: 'Sal', quantity: 10, unit: 'g' });
    expect(
      toKitItemPayload({ id: 'k', ownerId: 'w', kitProductId: 'kp', componentProductId: 'p', componentProductNameSnapshot: 'Bolo', componentUnitSnapshot: 'un', quantity: 2, createdAtMs: 1, updatedAtMs: 1 })
    ).toEqual({ kitProductId: 'kp', componentProductId: 'p', componentProductNameSnapshot: 'Bolo', componentUnitSnapshot: 'un', quantity: 2 });
    expect(
      toIngredientPriceHistoryPayload({ id: 'h', ownerId: 'w', ingredientId: 'i', ingredientNameSnapshot: 'Sal', unit: 'kg', packageQuantity: 1, packagePriceCents: 350, recordedDate: '2026-03-01', notes: 'Alta', createdAtMs: 1 })
    ).toEqual({ ingredientId: 'i', ingredientNameSnapshot: 'Sal', unit: 'kg', packageQuantity: 1, packagePriceCents: 350, recordedDate: '2026-03-01', notes: 'Alta' });
  });
});
