/**
 * Hook responsável pelas assinaturas em tempo real do workspace e sincronização automática de custos de kits.
 */
import { useEffect, useRef } from 'react';
import { recordErrorLog } from '@/src/services/errorLogService';
import {
  subscribeProductionCatalogCollections,
  subscribeWorkspaceCollections,
  syncWorkspaceKitCosts,
} from '@/src/services/ledgerService';
import type { LedgerSubscriptionControls } from '@/src/types/ledgerData';

interface UseLedgerSubscriptionsParams {
  authReady: boolean;
  uid: string | null;
  workspaceId: string | null;
  canEdit: boolean;
  autoSyncKits?: boolean;
  includeProductionCatalogs: boolean;
  loading: boolean;
  controls: LedgerSubscriptionControls;
}

/** Gerencia assinaturas principais, carregamento adiado de produção e sync de kits. */
export function useLedgerSubscriptions({
  authReady,
  uid,
  workspaceId,
  canEdit,
  autoSyncKits = canEdit,
  includeProductionCatalogs,
  loading,
  controls,
}: UseLedgerSubscriptionsParams) {
  const epochRef = useRef(0);
  const autoSyncedEpochRef = useRef<number>(-1);
  const productionCatalogsSubscribedEpochRef = useRef<number>(-1);
  const includeProductionCatalogsRef = useRef<boolean>(includeProductionCatalogs);
  includeProductionCatalogsRef.current = includeProductionCatalogs;

  const {
    loadedFlags, mapsRef, collectionCursorsRef, emitters,
    resetTracking, clearAllCollections, setLoadedFlags,
    setTailSyncCount, setHasTruncatedHistory, setListenerError,
  } = controls;

  useEffect(() => {
    epochRef.current += 1;
    const currentEpoch = epochRef.current;
    resetTracking();

    if (!authReady || !uid || !workspaceId) {
      clearAllCollections();
      return;
    }

    const initialIncludeProduction = includeProductionCatalogsRef.current;
    productionCatalogsSubscribedEpochRef.current = initialIncludeProduction ? currentEpoch : -1;

    return subscribeWorkspaceCollections({
      workspaceId,
      maps: mapsRef.current,
      emitters,
      cursorsMap: collectionCursorsRef.current,
      includeProductionCatalogs: initialIncludeProduction,
      isStale: () => currentEpoch !== epochRef.current,
      onCollectionLoaded: (key) => setLoadedFlags((prev) => ({ ...prev, [key]: true })),
      onTailSyncDelta: (delta) => setTailSyncCount((c) => Math.max(0, c + delta)),
      onTruncatedHistory: (truncated) => setHasTruncatedHistory(truncated),
      onError: (err) => setListenerError(err),
    });
  }, [
    authReady, uid, workspaceId, emitters, mapsRef, collectionCursorsRef,
    resetTracking, clearAllCollections, setLoadedFlags, setTailSyncCount,
    setHasTruncatedHistory, setListenerError,
  ]);

  useEffect(() => {
    if (!authReady || !uid || !workspaceId || !includeProductionCatalogs) return;
    const currentEpoch = epochRef.current;
    if (productionCatalogsSubscribedEpochRef.current === currentEpoch) return;
    productionCatalogsSubscribedEpochRef.current = currentEpoch;

    return subscribeProductionCatalogCollections({
      workspaceId,
      maps: mapsRef.current,
      emitters,
      cursorsMap: collectionCursorsRef.current,
      isStale: () => currentEpoch !== epochRef.current,
      onCollectionLoaded: (key) => setLoadedFlags((prev) => ({ ...prev, [key]: true })),
      onTailSyncDelta: (delta) => setTailSyncCount((c) => Math.max(0, c + delta)),
      onTruncatedHistory: (truncated) => setHasTruncatedHistory(truncated),
      onError: (err) => setListenerError(err),
    });
  }, [
    authReady, uid, workspaceId, includeProductionCatalogs, emitters, mapsRef,
    collectionCursorsRef, setLoadedFlags, setTailSyncCount, setHasTruncatedHistory, setListenerError,
  ]);

  useEffect(() => {
    if (!autoSyncKits || !workspaceId || !includeProductionCatalogs || loading) return;
    if (autoSyncedEpochRef.current === epochRef.current) return;
    autoSyncedEpochRef.current = epochRef.current;

    syncWorkspaceKitCosts(workspaceId, mapsRef.current, emitters.products).catch((err) => {
      const message = err instanceof Error ? err.message : 'Falha ao sincronizar custos dos kits.';
      recordErrorLog({ source: 'action', operation: 'syncWorkspaceKitCosts', path: `workspaces/${workspaceId}/products`, message, workspaceId, ownerId: uid });
    });
  }, [
    autoSyncKits, workspaceId, includeProductionCatalogs, loading, mapsRef, emitters,
    loadedFlags.products, loadedFlags.kitItems, loadedFlags.recipeItems,
    loadedFlags.ingredients, loadedFlags.customUnits,
  ]);

  return { epochRef };
}
