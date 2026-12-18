import { describe, expect, it, vi } from 'vitest';
import {
  buildLedgerDescriptorMap,
  CORE_SUBSCRIPTION_CONFIGS,
  PRODUCTION_SUBSCRIPTION_CONFIGS,
} from './collectionDescriptorMap';
import type { SubscriptionParams } from '@/src/services/ledger/ledgerTypes';

describe('collectionDescriptorMap', () => {
  it('mapeia todas as coleções principais e de produção para seus respectivos mapas e emissores', () => {
    const emitProducts = vi.fn();
    const emitIngredients = vi.fn();
    const params = {
      workspaceId: 'ws-1',
      maps: {
        products: new Map(),
        categories: new Map(),
        customUnits: new Map(),
        paymentMethods: new Map(),
        ingredients: new Map(),
        recipeItems: new Map(),
        kitItems: new Map(),
        customers: new Map(),
        sales: new Map(),
        saleItems: new Map(),
        payments: new Map(),
      },
      emitters: {
        products: emitProducts,
        categories: vi.fn(),
        customUnits: vi.fn(),
        paymentMethods: vi.fn(),
        ingredients: emitIngredients,
        recipeItems: vi.fn(),
        kitItems: vi.fn(),
        customers: vi.fn(),
        sales: vi.fn(),
        saleItems: vi.fn(),
        payments: vi.fn(),
      },
      cursorsMap: new Map(),
      onCollectionLoaded: vi.fn(),
      onTruncatedHistory: vi.fn(),
      onTailSyncDelta: vi.fn(),
      onError: vi.fn(),
      isStale: () => false,
    } as unknown as SubscriptionParams;

    const map = buildLedgerDescriptorMap(params);
    map.products.emit();
    map.ingredients.emit();

    expect(emitProducts).toHaveBeenCalledTimes(1);
    expect(emitIngredients).toHaveBeenCalledTimes(1);
    expect(CORE_SUBSCRIPTION_CONFIGS.length).toBe(8);
    expect(PRODUCTION_SUBSCRIPTION_CONFIGS.map((c) => c.collectionName)).toEqual([
      'ingredients',
      'recipeItems',
      'kitItems',
    ]);
  });
});
