import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const historyMocks = {
  fetchAllLedgerMaps: vi.fn(),
  fetchIngredientPriceHistoryEntries: vi.fn(),
  loadOlderPagedHistory: vi.fn(),
};

vi.mock('@/src/services/ledgerService', async () => {
  const actual = await vi.importActual<typeof import('@/src/services/ledgerService')>('@/src/services/ledgerService');
  return {
    ...actual,
    fetchAllLedgerMaps: (...args: unknown[]) => historyMocks.fetchAllLedgerMaps(...args),
    fetchIngredientPriceHistoryEntries: (...args: unknown[]) =>
      historyMocks.fetchIngredientPriceHistoryEntries(...args),
    loadOlderPagedHistory: (...args: unknown[]) => historyMocks.loadOlderPagedHistory(...args),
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

import { useLedgerHistoryActions } from '@/src/hooks/ledgerData/useLedgerHistoryActions';

describe('useLedgerHistoryActions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('recarrega histórico completo, usa cache por ingrediente e pagina registros antigos', async () => {
    const mapsRef = {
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
    };
    const nextMaps = { ...mapsRef.current };
    const emitAll = vi.fn();
    const emitHistory = vi.fn();
    const setHasTruncatedHistory = vi.fn();

    historyMocks.fetchAllLedgerMaps.mockResolvedValueOnce(nextMaps);
    historyMocks.fetchIngredientPriceHistoryEntries.mockResolvedValueOnce([
      {
        id: 'h1',
        ownerId: 'u1',
        ingredientId: 'ing_1',
        ingredientNameSnapshot: 'Leite',
        packageQuantity: 1,
        unit: 'l',
        packagePriceCents: 500,
        recordedDate: '2026-04-01',
        notes: '',
        createdAtMs: 1000,
      },
    ]);
    historyMocks.loadOlderPagedHistory.mockResolvedValueOnce(false);

    const { result } = renderHook(() =>
      useLedgerHistoryActions({
        authReady: true,
        uid: 'u1',
        workspaceId: 'ws_1',
        epochRef: { current: 1 },
        controls: {
          mapsRef,
          collectionCursorsRef: { current: new Map() },
          loadedIngredientHistoryIdsRef: { current: new Set() },
          emitters: {
            products: vi.fn(),
            categories: vi.fn(),
            customUnits: vi.fn(),
            paymentMethods: vi.fn(),
            ingredients: vi.fn(),
            ingredientPriceHistory: emitHistory,
            recipeItems: vi.fn(),
            kitItems: vi.fn(),
            customers: vi.fn(),
            sales: vi.fn(),
            saleItems: vi.fn(),
            payments: vi.fn(),
          },
          emitAll,
          setHasTruncatedHistory,
        },
      })
    );

    await act(async () => {
      await result.current.refreshFullHistory();
    });
    expect(emitAll).toHaveBeenCalledTimes(1);

    await act(async () => {
      await result.current.loadIngredientPriceHistory('ing_1');
      await result.current.loadIngredientPriceHistory('ing_1');
    });
    expect(historyMocks.fetchIngredientPriceHistoryEntries).toHaveBeenCalledTimes(1);
    expect(emitHistory).toHaveBeenCalledTimes(1);

    await act(async () => {
      await result.current.loadOlderHistory();
    });
    expect(setHasTruncatedHistory).toHaveBeenCalledWith(false);
  });

  it('registra erro e propaga exceção quando loadOlderPagedHistory falha', async () => {
    historyMocks.loadOlderPagedHistory.mockRejectedValueOnce(new Error('Falha de rede'));

    const { result } = renderHook(() =>
      useLedgerHistoryActions({
        authReady: true,
        uid: 'u1',
        workspaceId: 'ws_1',
        epochRef: { current: 1 },
        controls: {
          mapsRef: {
            current: {
              products: new Map(), categories: new Map(), customUnits: new Map(),
              paymentMethods: new Map(), ingredients: new Map(), ingredientPriceHistory: new Map(),
              recipeItems: new Map(), kitItems: new Map(), customers: new Map(),
              sales: new Map(), saleItems: new Map(), payments: new Map(),
            },
          },
          collectionCursorsRef: { current: new Map() },
          loadedIngredientHistoryIdsRef: { current: new Set() },
          emitters: {
            products: vi.fn(), categories: vi.fn(), customUnits: vi.fn(),
            paymentMethods: vi.fn(), ingredients: vi.fn(), ingredientPriceHistory: vi.fn(),
            recipeItems: vi.fn(), kitItems: vi.fn(), customers: vi.fn(),
            sales: vi.fn(), saleItems: vi.fn(), payments: vi.fn(),
          },
          emitAll: vi.fn(),
          setHasTruncatedHistory: vi.fn(),
        },
      })
    );

    await act(async () => {
      await expect(result.current.loadOlderHistory()).rejects.toThrow('Falha de rede');
    });

    expect(recordErrorLogMock).toHaveBeenCalledWith(
      expect.objectContaining({
        source: 'action',
        operation: 'loadOlderHistory',
        path: 'workspaces/ws_1/sales',
        message: 'Falha de rede',
        workspaceId: 'ws_1',
        ownerId: 'u1',
      })
    );
    expect(result.current.loadingOlderHistory).toBe(false);
  });
});
