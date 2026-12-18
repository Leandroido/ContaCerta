import { describe, expect, it, vi } from 'vitest';

vi.mock('@/src/services/firebase', () => ({ db: {} }));
vi.mock('firebase/firestore', () => ({
  doc: (...args: unknown[]) => ({ path: args.slice(1).join('/') }),
  deleteField: () => '__delete__',
  serverTimestamp: () => '__ts__',
}));

import { collectAffectedKitUpdates } from '@/src/services/ledger/kits/collectAffectedKitUpdates';
import type { LedgerMaps } from '@/src/services/ledger/ledgerTypes';
import type { KitItem, Product } from '@/src/types/ledger';

describe('collectAffectedKitUpdates', () => {
  it('atualiza snapshot e recalcula custo do kit quando componente muda', () => {
    const comp: Product = { id: 'p1', ownerId: 'u1', name: 'Bolo Novo', sku: '', category: 'Geral', active: true, unit: 'un', unitPriceCents: 1000, costPriceCents: 400, createdAtMs: 1, updatedAtMs: 1 };
    const kit: Product = { id: 'k1', ownerId: 'u1', name: 'Kit Festa', sku: '', category: 'Geral', active: true, unit: 'un', unitPriceCents: 2500, costPriceCents: 200, isKit: true, kitPricingMode: 'sum', createdAtMs: 1, updatedAtMs: 1 };
    const ki: KitItem = { id: 'ki1', ownerId: 'u1', kitProductId: 'k1', componentProductId: 'p1', componentProductNameSnapshot: 'Bolo Antigo', componentUnitSnapshot: 'un', quantity: 2, createdAtMs: 1, updatedAtMs: 1 };

    const maps = {
      products: new Map([['p1', comp], ['k1', kit]]),
      kitItems: new Map([['ki1', ki]]),
      recipeItems: new Map(),
      ingredients: new Map(),
      customUnits: new Map(),
    } as unknown as LedgerMaps;

    const res = collectAffectedKitUpdates(maps, new Map(maps.products), new Set(['p1']), 'workspaces/w1', 10);
    expect(res.updatedKitItems[0]?.componentProductNameSnapshot).toBe('Bolo Novo');
    expect(res.updatedKitProducts[0]?.costPriceCents).toBe(800);
    expect(res.ops).toHaveLength(2);
  });
});
