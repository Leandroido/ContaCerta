import { describe, expect, it, vi } from 'vitest';

vi.mock('firebase/firestore', () => ({
  deleteField: () => 'DELETE_FIELD',
  serverTimestamp: () => 'SERVER_TS',
}));
vi.mock('@/src/services/ledger/kitCostCascade', () => ({
  applyKitCascadeToMaps: vi.fn(),
}));

import {
  applyUnitUpdateToMapsAndEmit,
  buildCustomUnitUpdateState,
} from '@/src/services/ledger/customUnits/unitUpdateHelpers';
import type { LedgerSessionCtx } from '@/src/services/ledger/ledgerTypes';
import type { CustomUnit, Product } from '@/src/types/ledger';

describe('unitUpdateHelpers', () => {
  it('remove campos de conversão com deleteField quando conversão é limpa', () => {
    const existing: CustomUnit = {
      id: 'cu1', ownerId: 'u1', code: 'cx', label: 'Caixa',
      conversionQuantity: 12, conversionBaseUnit: 'un', createdAtMs: 1, updatedAtMs: 1,
    };

    const { unitUpdateData, updatedMainUnit } = buildCustomUnitUpdateState(
      existing,
      { code: 'cx', label: 'Caixa Grande' },
      99
    );

    expect(unitUpdateData.conversionQuantity).toBe('DELETE_FIELD');
    expect(unitUpdateData.conversionBaseUnit).toBe('DELETE_FIELD');
    expect(updatedMainUnit.conversionQuantity).toBeUndefined();
    expect(updatedMainUnit.conversionBaseUnit).toBeUndefined();
  });

  it('sincroniza mapas em memória e dispara apenas os emitters afetados', () => {
    const emitters = {
      customUnits: vi.fn(), products: vi.fn(), ingredients: vi.fn(),
      recipeItems: vi.fn(), kitItems: vi.fn(),
    };
    const ctx = {
      maps: {
        customUnits: new Map(), products: new Map(), ingredients: new Map(),
        recipeItems: new Map(), kitItems: new Map(),
      },
      emitters,
    } as unknown as LedgerSessionCtx;

    const unit: CustomUnit = { id: 'cu1', ownerId: 'u1', code: 'cx', label: 'Caixa', createdAtMs: 1, updatedAtMs: 2 };
    const prod = { id: 'p1', name: 'Item' } as Product;

    applyUnitUpdateToMapsAndEmit(
      ctx, 'cu1', unit, [], new Map([['p1', prod]]),
      { ops: [], updatedKitProducts: [], updatedKitItems: [] },
      [], new Map(), new Map()
    );

    expect(ctx.maps.customUnits.get('cu1')).toEqual(unit);
    expect(emitters.customUnits).toHaveBeenCalledTimes(1);
    expect(emitters.products).toHaveBeenCalledTimes(1);
    expect(emitters.ingredients).not.toHaveBeenCalled();
    expect(emitters.recipeItems).not.toHaveBeenCalled();
    expect(emitters.kitItems).not.toHaveBeenCalled();
  });

  it('grava campos de conversão quando informados e emite todos os catálogos afetados', () => {
    const existing: CustomUnit = {
      id: 'cu1', ownerId: 'u1', code: 'cx', label: 'Caixa', createdAtMs: 1, updatedAtMs: 1,
    };
    const { unitUpdateData, updatedMainUnit } = buildCustomUnitUpdateState(
      existing,
      { code: 'cx', label: 'Caixa 12un', conversionQuantity: 12, conversionBaseUnit: 'un' },
      123
    );
    expect(unitUpdateData).toMatchObject({ conversionQuantity: 12, conversionBaseUnit: 'un' });
    expect(updatedMainUnit).toMatchObject({ conversionQuantity: 12, conversionBaseUnit: 'un', updatedAtMs: 123 });

    const emitters = {
      customUnits: vi.fn(), products: vi.fn(), ingredients: vi.fn(),
      recipeItems: vi.fn(), kitItems: vi.fn(),
    };
    const ctx = {
      maps: {
        customUnits: new Map(), products: new Map(), ingredients: new Map(),
        recipeItems: new Map(), kitItems: new Map(),
      },
      emitters,
    } as unknown as LedgerSessionCtx;

    const depUnit: CustomUnit = { id: 'cu2', ownerId: 'u1', code: 'dz', label: 'Dúzia', createdAtMs: 1, updatedAtMs: 2 };
    applyUnitUpdateToMapsAndEmit(
      ctx,
      'cu1',
      updatedMainUnit,
      [depUnit],
      new Map(),
      { ops: [], updatedKitProducts: [{ id: 'k1' } as Product], updatedKitItems: [] },
      [{ id: 'ing1', ownerId: 'u1', name: 'Ovo', unit: 'un', packageQuantity: 12, packagePriceCents: 1000, notes: '', createdAtMs: 1, updatedAtMs: 2 }],
      new Map([['r1', { id: 'r1', ownerId: 'u1', productId: 'p1', ingredientId: 'ing1', ingredientNameSnapshot: 'Ovo', quantity: 2, unit: 'un', createdAtMs: 1, updatedAtMs: 2 }]]),
      new Map([['ki1', { id: 'ki1', ownerId: 'u1', kitProductId: 'k1', componentProductId: 'p1', componentProductNameSnapshot: 'Bolo', componentUnitSnapshot: 'un', quantity: 1, createdAtMs: 1, updatedAtMs: 2 }]])
    );

    expect(ctx.maps.customUnits.get('cu2')).toEqual(depUnit);
    expect(emitters.customUnits).toHaveBeenCalledTimes(1);
    expect(emitters.products).toHaveBeenCalledTimes(1);
    expect(emitters.ingredients).toHaveBeenCalledTimes(1);
    expect(emitters.recipeItems).toHaveBeenCalledTimes(1);
    expect(emitters.kitItems).toHaveBeenCalledTimes(1);
  });
});
