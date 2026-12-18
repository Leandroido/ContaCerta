import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/src/services/ledgerService', async () => {
  const actual = await vi.importActual<typeof import('@/src/services/ledgerService')>('@/src/services/ledgerService');
  return {
    ...actual,
    createEmptyLedgerMaps: () => ({
      products: new Map(),
      categories: new Map(),
      customUnits: new Map(),
      paymentMethods: new Map(),
      ingredients: new Map(),
      ingredientPriceHistory: new Map(),
      recipeItems: new Map(),
      kitItems: new Map(),
      customers: new Map(),
      sales: new Map(),
      saleItems: new Map(),
      payments: new Map(),
    }),
  };
});

import { useLedgerCollectionsState } from '@/src/hooks/ledgerData/useLedgerCollectionsState';

describe('useLedgerCollectionsState', () => {
  it('emite coleções ordenadas a partir de mapsRef e limpa estados ao resetar', () => {
    const { result } = renderHook(() => useLedgerCollectionsState());

    act(() => {
      result.current.mapsRef.current.products.set('p1', {
        id: 'p1',
        ownerId: 'u1',
        name: 'Zebra Bolo',
        sku: '',
        category: 'Bolos',
        unit: 'un',
        unitPriceCents: 1000,
        active: true,
        showInSales: true,
        createdAtMs: 1,
        updatedAtMs: 1,
      });
      result.current.mapsRef.current.products.set('p2', {
        id: 'p2',
        ownerId: 'u1',
        name: 'Abacaxi Torta',
        sku: '',
        category: 'Tortas',
        unit: 'un',
        unitPriceCents: 2000,
        active: true,
        showInSales: true,
        createdAtMs: 2,
        updatedAtMs: 2,
      });
      result.current.emitAll();
    });

    expect(result.current.products.map((p) => p.name)).toEqual(['Abacaxi Torta', 'Zebra Bolo']);

    act(() => {
      result.current.setTailSyncCount(2);
      result.current.setHasTruncatedHistory(true);
      result.current.resetTracking();
      result.current.clearAllCollections();
    });

    expect(result.current.products).toEqual([]);
    expect(result.current.tailSyncCount).toBe(0);
    expect(result.current.hasTruncatedHistory).toBe(false);
    expect(result.current.mapsRef.current.products.size).toBe(0);
  });
});
