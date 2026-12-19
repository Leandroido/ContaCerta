import { describe, expect, it } from 'vitest';
import { createEmptyLedgerMaps } from '@/src/services/ledger/ledgerTypes';

describe('ledgerTypes', () => {
  it('cria mapas independentes e vazios para todas as 12 coleções', () => {
    const first = createEmptyLedgerMaps();
    const second = createEmptyLedgerMaps();

    expect(Object.keys(first)).toHaveLength(12);
    for (const map of Object.values(first)) {
      expect(map).toBeInstanceOf(Map);
      expect(map.size).toBe(0);
    }

    first.products.set('p1', {
      id: 'p1',
      ownerId: 'u1',
      name: 'Pão',
      sku: '',
      category: 'Geral',
      unit: 'un',
      unitPriceCents: 100,
      active: true,
      createdAtMs: 1,
      updatedAtMs: 1,
    });
    expect(second.products.size).toBe(0);
  });
});
