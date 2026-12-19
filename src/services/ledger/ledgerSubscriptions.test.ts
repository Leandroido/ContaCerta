import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createEmptyLedgerMaps, type LedgerEmitters, type SubscriptionParams } from '@/src/services/ledger/ledgerTypes';
import {
  subscribeProductionCatalogCollections,
  subscribeWorkspaceCollections,
} from '@/src/services/ledger/ledgerSubscriptions';

const mocks = vi.hoisted(() => ({
  setupPagedCollectionSubscription: vi.fn(() => vi.fn()),
}));

vi.mock('@/src/services/ledger/subscriptions/pagedCollectionListener', () => ({
  setupPagedCollectionSubscription: mocks.setupPagedCollectionSubscription,
}));

function makeParams(overrides: Partial<SubscriptionParams> = {}): SubscriptionParams {
  const emitters: LedgerEmitters = {
    products: vi.fn(),
    categories: vi.fn(),
    customUnits: vi.fn(),
    paymentMethods: vi.fn(),
    ingredients: vi.fn(),
    ingredientPriceHistory: vi.fn(),
    recipeItems: vi.fn(),
    kitItems: vi.fn(),
    customers: vi.fn(),
    sales: vi.fn(),
    saleItems: vi.fn(),
    payments: vi.fn(),
  };
  return {
    workspaceId: 'ws-1',
    maps: createEmptyLedgerMaps(),
    emitters,
    cursorsMap: new Map(),
    isStale: () => false,
    onCollectionLoaded: vi.fn(),
    onTailSyncDelta: vi.fn(),
    onTruncatedHistory: vi.fn(),
    onError: vi.fn(),
    ...overrides,
  };
}

describe('ledgerSubscriptions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('inscreve apenas coleções principais quando includeProductionCatalogs é false e cancela todas', () => {
    const unsubFn = vi.fn();
    mocks.setupPagedCollectionSubscription.mockReturnValue(unsubFn);

    const dispose = subscribeWorkspaceCollections(makeParams({ includeProductionCatalogs: false }));
    const coreCount = mocks.setupPagedCollectionSubscription.mock.calls.length;
    expect(coreCount).toBeGreaterThan(0);

    dispose();
    expect(unsubFn).toHaveBeenCalledTimes(coreCount);
  });

  it('inscreve também catálogos de produção quando habilitado ou sob demanda', () => {
    const coreDispose = subscribeWorkspaceCollections(makeParams({ includeProductionCatalogs: false }));
    const coreCount = mocks.setupPagedCollectionSubscription.mock.calls.length;
    coreDispose();
    mocks.setupPagedCollectionSubscription.mockClear();

    subscribeWorkspaceCollections(makeParams({ includeProductionCatalogs: true }));
    const fullCount = mocks.setupPagedCollectionSubscription.mock.calls.length;
    expect(fullCount).toBeGreaterThan(coreCount);

    mocks.setupPagedCollectionSubscription.mockClear();
    subscribeProductionCatalogCollections(makeParams());
    expect(mocks.setupPagedCollectionSubscription.mock.calls.length).toBe(fullCount - coreCount);
  });
});
