/**
 * Hook com ações sob demanda de sincronização completa e paginação histórica do livro-razão.
 */
import type React from 'react';
import { useCallback, useState } from 'react';
import { recordErrorLog } from '@/src/services/errorLogService';
import {
  fetchAllLedgerMaps,
  fetchIngredientPriceHistoryEntries,
  loadOlderPagedHistory,
} from '@/src/services/ledgerService';
import type { LedgerSubscriptionControls } from '@/src/types/ledgerData';
import { upsertCollectionItems } from '@/src/utils/collectionSync';

interface UseLedgerHistoryActionsParams {
  authReady: boolean;
  uid: string | null;
  workspaceId: string | null;
  epochRef: React.MutableRefObject<number>;
  controls: Pick<
    LedgerSubscriptionControls,
    | 'mapsRef'
    | 'collectionCursorsRef'
    | 'loadedIngredientHistoryIdsRef'
    | 'emitters'
    | 'emitAll'
    | 'setHasTruncatedHistory'
  >;
}

/** Fornece recarga manual de histórico completo, histórico de preços de insumos e paginação antiga. */
export function useLedgerHistoryActions({
  authReady,
  uid,
  workspaceId,
  epochRef,
  controls,
}: UseLedgerHistoryActionsParams) {
  const {
    mapsRef, collectionCursorsRef, loadedIngredientHistoryIdsRef,
    emitters, emitAll, setHasTruncatedHistory,
  } = controls;
  const [manualSyncing, setManualSyncing] = useState(false);
  const [loadingPriceHistory, setLoadingPriceHistory] = useState(false);
  const [loadingOlderHistory, setLoadingOlderHistory] = useState(false);

  const refreshFullHistory = useCallback(async (): Promise<void> => {
    if (!authReady || !uid || !workspaceId) return;
    const targetEpoch = epochRef.current;

    setManualSyncing(true);
    try {
      const nextMaps = await fetchAllLedgerMaps(workspaceId);
      if (targetEpoch !== epochRef.current) return;
      mapsRef.current = nextMaps;
      emitAll();
    } finally {
      if (targetEpoch === epochRef.current) setManualSyncing(false);
    }
  }, [authReady, uid, workspaceId, epochRef, mapsRef, emitAll]);

  const loadIngredientPriceHistory = useCallback(
    async (ingredientId?: string): Promise<void> => {
      if (!workspaceId) return;
      if (ingredientId && loadedIngredientHistoryIdsRef.current.has(ingredientId)) return;
      setLoadingPriceHistory(true);
      try {
        const entries = await fetchIngredientPriceHistoryEntries(workspaceId, ingredientId);
        upsertCollectionItems(mapsRef.current.ingredientPriceHistory, entries);
        if (ingredientId) loadedIngredientHistoryIdsRef.current.add(ingredientId);
        emitters.ingredientPriceHistory();
      } finally {
        setLoadingPriceHistory(false);
      }
    },
    [workspaceId, mapsRef, loadedIngredientHistoryIdsRef, emitters]
  );

  const loadOlderHistory = useCallback(async (): Promise<void> => {
    if (!workspaceId || loadingOlderHistory) return;
    setLoadingOlderHistory(true);
    try {
      const stillTruncated = await loadOlderPagedHistory(
        workspaceId,
        mapsRef.current,
        { sales: emitters.sales, saleItems: emitters.saleItems, payments: emitters.payments },
        collectionCursorsRef.current
      );
      setHasTruncatedHistory(stillTruncated);
    } catch (err) {
      recordErrorLog({
        source: 'action',
        operation: 'loadOlderHistory',
        path: `workspaces/${workspaceId}/sales`,
        message: err instanceof Error ? err.message : 'Falha ao carregar registros antigos.',
        workspaceId,
        ownerId: uid,
      });
      throw err;
    } finally {
      setLoadingOlderHistory(false);
    }
  }, [workspaceId, uid, loadingOlderHistory, mapsRef, collectionCursorsRef, emitters, setHasTruncatedHistory]);

  return {
    manualSyncing,
    loadingPriceHistory,
    loadingOlderHistory,
    refreshFullHistory,
    loadIngredientPriceHistory,
    loadOlderHistory,
  };
}
