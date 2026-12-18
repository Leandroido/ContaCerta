import { describe, expect, it } from 'vitest';
import { computeIngredientPriceDeltaPct } from './ingredientPriceDelta';
import type { CustomUnit, IngredientPriceHistoryEntry } from '@/src/types/ledger';

function makeEntry(
  overrides: Partial<IngredientPriceHistoryEntry>
): IngredientPriceHistoryEntry {
  return {
    id: 'h-1',
    ownerId: 'ws-1',
    ingredientId: 'ing-1',
    ingredientNameSnapshot: 'Farinha',
    unit: 'kg',
    packageQuantity: 1,
    packagePriceCents: 1000,
    recordedDate: '2026-03-10',
    notes: '',
    createdAtMs: 1000,
    ...overrides,
  };
}

describe('computeIngredientPriceDeltaPct', () => {
  it('retorna null quando não existe registro anterior', () => {
    expect(computeIngredientPriceDeltaPct(makeEntry({}), undefined, [])).toBeNull();
  });

  it('calcula variação positiva convertendo unidades compatíveis (g para kg)', () => {
    const current = makeEntry({ unit: 'kg', packageQuantity: 1, packagePriceCents: 1500 });
    const previous = makeEntry({
      id: 'h-0',
      unit: 'g',
      packageQuantity: 500,
      packagePriceCents: 500,
    });
    const delta = computeIngredientPriceDeltaPct(current, previous, []);
    expect(delta).toBeCloseTo(50, 2);
  });

  it('calcula variação negativa usando unidade personalizada', () => {
    const customUnits: CustomUnit[] = [
      {
        id: 'cu-1',
        ownerId: 'ws-1',
        code: 'sc',
        label: 'Saco 25kg',
        conversionQuantity: 25,
        conversionBaseUnit: 'kg',
        createdAtMs: 1,
        updatedAtMs: 1,
      },
    ];
    const current = makeEntry({ unit: 'sc', packageQuantity: 1, packagePriceCents: 20000 });
    const previous = makeEntry({
      id: 'h-0',
      unit: 'kg',
      packageQuantity: 1,
      packagePriceCents: 1000,
    });
    const delta = computeIngredientPriceDeltaPct(current, previous, customUnits);
    expect(delta).toBeCloseTo(-20, 2);
  });

  it('retorna null quando as unidades são incompatíveis', () => {
    const current = makeEntry({ unit: 'kg', packageQuantity: 1, packagePriceCents: 1000 });
    const previous = makeEntry({ id: 'h-0', unit: 'L', packageQuantity: 1, packagePriceCents: 1000 });
    expect(computeIngredientPriceDeltaPct(current, previous, [])).toBeNull();
  });
});
