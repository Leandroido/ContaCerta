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
});
