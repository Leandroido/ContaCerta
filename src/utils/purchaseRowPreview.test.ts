import { describe, expect, it } from 'vitest';
import { computePurchaseRowCostPreview } from '@/src/utils/purchaseRowPreview';
import type { Ingredient } from '@/src/types/ledger';

const baseIngredient: Ingredient = {
  id: 'ing-1',
  ownerId: 'u1',
  name: 'Farinha',
  unit: 'kg',
  packageQuantity: 1,
  packagePriceCents: 1000,
  notes: '',
  createdAtMs: 1,
  updatedAtMs: 1,
};

describe('computePurchaseRowCostPreview', () => {
  it('retorna nulos quando ingrediente ou valores digitados são inválidos', () => {
    expect(computePurchaseRowCostPreview(undefined, '1', '10,00', 'kg', [])).toEqual({
      newNormalizedCostCents: null,
      oldNormalizedCostCents: null,
      deltaPct: null,
    });
    expect(computePurchaseRowCostPreview(baseIngredient, '0', '10,00', 'kg', [])).toEqual({
      newNormalizedCostCents: null,
      oldNormalizedCostCents: null,
      deltaPct: null,
    });
  });

  it('calcula novo custo unitário normalizado e variação percentual com conversão de unidade', () => {
    // 500 g por R$ 6,00 -> R$ 12,00/kg vs R$ 10,00/kg anterior (+20%)
    const preview = computePurchaseRowCostPreview(baseIngredient, '500', '6,00', 'g', []);
    expect(preview.oldNormalizedCostCents).toBe(1000);
    expect(preview.newNormalizedCostCents).toBe(1200);
    expect(preview.deltaPct).toBeCloseTo(20, 4);
  });
});
