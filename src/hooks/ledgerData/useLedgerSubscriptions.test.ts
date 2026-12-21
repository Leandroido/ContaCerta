import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { LedgerSubscriptionControls } from '@/src/types/ledgerData';
import { createDefaultLoadedFlags } from '@/src/utils/ledgerLoadingHelpers';

const subMocks = {
  subscribeWorkspaceCollections: vi.fn(),
  subscribeProductionCatalogCollections: vi.fn(),
  syncWorkspaceKitCosts: vi.fn().mockResolvedValue(undefined),
};

vi.mock('@/src/services/ledgerService', async () => {
  const actual = await vi.importActual<typeof import('@/src/services/ledgerService')>('@/src/services/ledgerService');
  return {
    ...actual,
    subscribeWorkspaceCollections: (...args: unknown[]) => subMocks.subscribeWorkspaceCollections(...args),
    subscribeProductionCatalogCollections: (...args: unknown[]) =>
      subMocks.subscribeProductionCatalogCollections(...args),
    syncWorkspaceKitCosts: (...args: unknown[]) => subMocks.syncWorkspaceKitCosts(...args),
  };
});

const recordErrorLogMock = vi.fn();
vi.mock('@/src/services/errorLogService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/src/services/errorLogService')>();
  return {
    ...actual,
    recordErrorLog: (...args: unknown[]) => recordErrorLogMock(...args),
  };
});

import { useLedgerSubscriptions } from '@/src/hooks/ledgerData/useLedgerSubscriptions';

function makeControls(overrides?: Partial<LedgerSubscriptionControls>): LedgerSubscriptionControls {
  return {
    loadedFlags: {
      ...createDefaultLoadedFlags(),
      products: true,
      categories: true,
      customUnits: true,
      paymentMethods: true,
      ingredients: true,
      recipeItems: true,
      kitItems: true,
      customers: true,
      sales: true,
      saleItems: true,
      payments: true,
    },
    mapsRef: {
      current: {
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
      },
    },
    collectionCursorsRef: { current: new Map() },
    loadedIngredientHistoryIdsRef: { current: new Set() },
    emitters: {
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
    },
    emitAll: vi.fn(),
    resetTracking: vi.fn(),
    clearAllCollections: vi.fn(),
    setLoadedFlags: vi.fn(),
    setTailSyncCount: vi.fn(),
    setHasTruncatedHistory: vi.fn(),
    setListenerError: vi.fn(),
    ...overrides,
  };
}

describe('useLedgerSubscriptions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('limpa coleções quando não autenticado e assina + sincroniza kits quando carregado', async () => {
    const controls = makeControls();
    const unsubMain = vi.fn();
    subMocks.subscribeWorkspaceCollections.mockReturnValue(unsubMain);

    const { rerender, unmount } = renderHook(
      ({ uid, loading }: { uid: string | null; loading: boolean }) =>
        useLedgerSubscriptions({
          authReady: true,
          uid,
          workspaceId: 'ws_1',
          canEdit: true,
          includeProductionCatalogs: true,
          loading,
          controls,
        }),
      { initialProps: { uid: null as string | null, loading: true } }
    );

    expect(controls.clearAllCollections).toHaveBeenCalledTimes(1);
    expect(subMocks.subscribeWorkspaceCollections).not.toHaveBeenCalled();

    rerender({ uid: 'u1', loading: false });

    await waitFor(() => expect(subMocks.subscribeWorkspaceCollections).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(subMocks.syncWorkspaceKitCosts).toHaveBeenCalledTimes(1));

    unmount();
    expect(unsubMain).toHaveBeenCalledTimes(1);
  });

  it('registra erro estruturado sem quebrar fluxo quando syncWorkspaceKitCosts falha', async () => {
    const controls = makeControls();
    subMocks.subscribeWorkspaceCollections.mockReturnValue(vi.fn());
    subMocks.syncWorkspaceKitCosts.mockRejectedValueOnce(new Error('quota exceeded'));

    renderHook(() =>
      useLedgerSubscriptions({
        authReady: true,
        uid: 'u1',
        workspaceId: 'ws_1',
        canEdit: true,
        includeProductionCatalogs: true,
        loading: false,
        controls,
      })
    );

    await waitFor(() =>
      expect(recordErrorLogMock).toHaveBeenCalledWith(
        expect.objectContaining({
          source: 'action',
          operation: 'syncWorkspaceKitCosts',
          path: 'workspaces/ws_1/products',
          message: 'quota exceeded',
          workspaceId: 'ws_1',
          ownerId: 'u1',
        })
      )
    );
  });
});
