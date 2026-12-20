import { describe, expect, it, vi } from 'vitest';

const commitMock = vi.fn(async () => undefined);
vi.mock('@/src/services/firebase', () => ({ db: {} }));
vi.mock('@/src/services/firestoreMappers', () => ({ commitChunkedOps: (...args: unknown[]) => commitMock(...(args as [])) }));
vi.mock('firebase/firestore', () => ({
  doc: (...args: unknown[]) => ({ path: args.slice(1).join('/') }),
  deleteField: () => '__delete__',
  serverTimestamp: () => '__ts__',
}));

import { syncWorkspaceKitCosts } from '@/src/services/ledger/kits/syncWorkspaceKitCosts';
import type { LedgerMaps } from '@/src/services/ledger/ledgerTypes';
import type { KitItem, Product } from '@/src/types/ledger';

describe('syncWorkspaceKitCosts', () => {
  it('sincroniza kits com custo divergente e emite atualização de produtos', async () => {
    const comp: Product = { id: 'p1', ownerId: 'u1', name: 'Item', sku: '', category: 'Geral', active: true, unit: 'un', unitPriceCents: 1000, costPriceCents: 300, createdAtMs: 1, updatedAtMs: 1 };
    const kit: Product = { id: 'k1', ownerId: 'u1', name: 'Kit', sku: '', category: 'Geral', active: true, unit: 'un', unitPriceCents: 2000, costPriceCents: 100, isKit: true, kitPricingMode: 'sum', createdAtMs: 1, updatedAtMs: 1 };
    const ki: KitItem = { id: 'ki1', ownerId: 'u1', kitProductId: 'k1', componentProductId: 'p1', componentProductNameSnapshot: 'Item', componentUnitSnapshot: 'un', quantity: 2, createdAtMs: 1, updatedAtMs: 1 };
    const maps = {
      products: new Map([['p1', comp], ['k1', kit]]),
      kitItems: new Map([['ki1', ki]]),
      recipeItems: new Map(),
      ingredients: new Map(),
      customUnits: new Map(),
    } as unknown as LedgerMaps;
    const emitProducts = vi.fn();

    await syncWorkspaceKitCosts('w1', maps, emitProducts);
    expect(maps.products.get('k1')?.costPriceCents).toBe(600);
    expect(emitProducts).toHaveBeenCalledTimes(1);
    expect(commitMock).toHaveBeenCalledTimes(1);
  });

  it('retorna antecipadamente quando não há itens de kit ou produtos kit', async () => {
    commitMock.mockClear();
    const emitProducts = vi.fn();

    await syncWorkspaceKitCosts(
      'w1',
      { kitItems: new Map(), products: new Map() } as unknown as LedgerMaps,
      emitProducts
    );
    expect(commitMock).not.toHaveBeenCalled();

    const normalProd: Product = { id: 'p1', ownerId: 'u1', name: 'Item', sku: '', category: 'Geral', active: true, unit: 'un', unitPriceCents: 1000, createdAtMs: 1, updatedAtMs: 1 };
    const ki: KitItem = { id: 'ki1', ownerId: 'u1', kitProductId: 'k1', componentProductId: 'p1', componentProductNameSnapshot: 'Item', componentUnitSnapshot: 'un', quantity: 2, createdAtMs: 1, updatedAtMs: 1 };

    await syncWorkspaceKitCosts(
      'w1',
      {
        kitItems: new Map([['ki1', ki]]),
        products: new Map([['p1', normalProd]]),
        recipeItems: new Map(),
        ingredients: new Map(),
        customUnits: new Map(),
      } as unknown as LedgerMaps,
      emitProducts
    );
    expect(commitMock).not.toHaveBeenCalled();
  });

  it('não dispara atualizações quando o custo calculado já é igual ao custo do kit', async () => {
    commitMock.mockClear();
    const emitProducts = vi.fn();
    const comp: Product = { id: 'p1', ownerId: 'u1', name: 'Item', sku: '', category: 'Geral', active: true, unit: 'un', unitPriceCents: 1000, costPriceCents: 300, createdAtMs: 1, updatedAtMs: 1 };
    const kit: Product = { id: 'k1', ownerId: 'u1', name: 'Kit', sku: '', category: 'Geral', active: true, unit: 'un', unitPriceCents: 2000, costPriceCents: 600, isKit: true, kitPricingMode: 'sum', createdAtMs: 1, updatedAtMs: 1 };
    const ki: KitItem = { id: 'ki1', ownerId: 'u1', kitProductId: 'k1', componentProductId: 'p1', componentProductNameSnapshot: 'Item', componentUnitSnapshot: 'un', quantity: 2, createdAtMs: 1, updatedAtMs: 1 };

    await syncWorkspaceKitCosts(
      'w1',
      {
        products: new Map([['p1', comp], ['k1', kit]]),
        kitItems: new Map([['ki1', ki]]),
        recipeItems: new Map(),
        ingredients: new Map(),
        customUnits: new Map(),
      } as unknown as LedgerMaps,
      emitProducts
    );
    expect(commitMock).not.toHaveBeenCalled();
    expect(emitProducts).not.toHaveBeenCalled();
  });
});
