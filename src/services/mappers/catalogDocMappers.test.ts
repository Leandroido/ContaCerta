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
});
