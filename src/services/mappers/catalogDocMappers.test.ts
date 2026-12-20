import type { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/src/services/mappers/firestoreBatchHelpers', () => ({
  timestampToMs: () => 1000,
}));

import {
  mapCategoryDoc,
  mapCustomUnitDoc,
  mapPaymentMethodDoc,
  mapProductDoc,
} from '@/src/services/mappers/catalogDocMappers';

const snap = (id: string, data: Record<string, unknown>) =>
  ({ id, data: () => data }) as unknown as QueryDocumentSnapshot<DocumentData>;

describe('catalogDocMappers', () => {
  it('mapeia produto, unidade com conversão, categoria e forma de pagamento', () => {
    const product = mapProductDoc(
      snap('p1', { name: 'Kit', unitPriceCents: 2000, costPriceCents: 999.6, isKit: true, kitPricingMode: 'sum', active: true })
    );
    expect(product.costPriceCents).toBe(1000);
    expect(product.kitPricingMode).toBe('sum');

    const unit = mapCustomUnitDoc(snap('cu1', { code: 'cx', label: 'Caixa', conversionQuantity: 12, conversionBaseUnit: 'un' }));
    expect(unit.conversionQuantity).toBe(12);
    expect(mapCategoryDoc(snap('cat1', { name: ' Bolos ' })).name).toBe('Bolos');
    expect(mapPaymentMethodDoc(snap('pm1', { code: 'pix', label: 'Pix' })).active).toBe(true);
  });

  it('cobre metadados de receita, valores vazios e descarte de campos inválidos', () => {
    const full = mapProductDoc(
      snap('p2', {
        showInSales: false,
        recipeYield: 12,
        recipeNotes: 'Forno 180C',
        recipeCompleted: true,
        isKit: false,
        kitPricingMode: 'invalido',
        costPriceCents: Number.NaN,
      })
    );
    expect(full.showInSales).toBe(false);
    expect(full.recipeYield).toBe(12);
    expect(full.recipeNotes).toBe('Forno 180C');
    expect(full.recipeCompleted).toBe(true);
    expect(full.isKit).toBe(false);
    expect(full.kitPricingMode).toBeUndefined();
    expect(full.costPriceCents).toBeUndefined();

    const minimal = mapProductDoc(snap('p3', { recipeYield: 0, recipeNotes: '   ' }));
    expect(minimal.category).toBe('Geral');
    expect(minimal.unit).toBe('un');
    expect(minimal.recipeYield).toBeUndefined();
    expect(minimal.recipeNotes).toBeUndefined();

    const unitFallback = mapCustomUnitDoc(snap('cu2', { code: 'cx', conversionQuantity: 0, conversionBaseUnit: '   ' }));
    expect(unitFallback.label).toBe('cx');
    expect(unitFallback.conversionQuantity).toBeUndefined();
    expect(unitFallback.conversionBaseUnit).toBeUndefined();

    expect(mapCategoryDoc(snap('cat2', {})).name).toBe('');
    const pmInactive = mapPaymentMethodDoc(snap('pm2', { code: 'deb', active: false }));
    expect(pmInactive.label).toBe('deb');
    expect(pmInactive.active).toBe(false);
  });
});
