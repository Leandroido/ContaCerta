/**
 * Hook central de dados financeiros e operacionais da empresa ativa.
 * Orquestra estado local, assinaturas em tempo real, paginação histórica e mutações autorizadas.
 */
import { useMemo } from 'react';
import { useAuth } from '@/src/context/AuthContext';
import { useLedgerCollectionsState } from '@/src/hooks/ledgerData/useLedgerCollectionsState';
import { useLedgerHistoryActions } from '@/src/hooks/ledgerData/useLedgerHistoryActions';
import { useLedgerProductMutations } from '@/src/hooks/ledgerData/useLedgerProductMutations';
import { useLedgerSalesAndWorkspaceMutations } from '@/src/hooks/ledgerData/useLedgerSalesAndWorkspaceMutations';
import { useLedgerSubscriptions } from '@/src/hooks/ledgerData/useLedgerSubscriptions';
import { useLedgerWorkspaceCatalogMutations } from '@/src/hooks/ledgerData/useLedgerWorkspaceCatalogMutations';
import type { LedgerSessionCtx } from '@/src/services/ledgerService';
import type { CustomerBalanceSummary, WorkspaceRole } from '@/src/types/ledger';
import { canEditWorkspaceData, computeCustomerBalances, getTodayISODate } from '@/src/utils/ledger';
import {
  computeHasLargeHistory,
  isCoreLedgerLoading,
  isOverviewLedgerLoading,
} from '@/src/utils/ledgerLoadingHelpers';

export interface UseLedgerDataOptions {
  /** Define se `ingredients`, `recipeItems` e `kitItems` devem ser assinados imediatamente (padrão: `true`). */
  includeProductionCatalogs?: boolean;
}

/** Conecta o workspace autenticado aos sub-hooks de estado, sincronização e operações de domínio. */
export function useLedgerData(
  workspaceId: string | null,
  activeRole: WorkspaceRole,
  options?: UseLedgerDataOptions
) {
  const { authReady, user } = useAuth();
  const uid = user?.uid ?? null;
  const canEdit = canEditWorkspaceData(activeRole);
  const includeProductionCatalogs = options?.includeProductionCatalogs ?? true;

  const state = useLedgerCollectionsState();
  const loading = isCoreLedgerLoading(uid, workspaceId, state.loadedFlags, includeProductionCatalogs);
  const overviewLoading = isOverviewLedgerLoading(uid, workspaceId, state.loadedFlags);

  const { epochRef } = useLedgerSubscriptions({
    authReady, uid, workspaceId, canEdit, autoSyncKits: activeRole === 'admin', includeProductionCatalogs, loading, controls: state,
  });

  const historyActions = useLedgerHistoryActions({
    authReady, uid, workspaceId, epochRef, controls: state,
  });

  function getSessionCtx(): LedgerSessionCtx {
    if (!uid || !workspaceId) throw new Error('Sessão ou empresa não carregada.');
    if (!canEdit) throw new Error('Seu perfil é somente leitura nesta empresa.');
    return { uid, workspaceId, maps: state.mapsRef.current, emitters: state.emitters };
  }

  const catalogMutations = useLedgerWorkspaceCatalogMutations(getSessionCtx);
  const productMutations = useLedgerProductMutations(getSessionCtx, state.loadedIngredientHistoryIdsRef);
  const salesMutations = useLedgerSalesAndWorkspaceMutations(getSessionCtx);

  const syncingHistory = historyActions.manualSyncing || state.tailSyncCount > 0;
  const hasLargeHistory = computeHasLargeHistory([
    state.products, state.categories, state.customUnits, state.paymentMethods,
    state.ingredients, state.ingredientPriceHistory, state.recipeItems, state.kitItems,
    state.customers, state.sales, state.saleItems, state.payments,
  ]);

  const todayIso = getTodayISODate();
  const customerBalances: CustomerBalanceSummary[] = useMemo(
    () => computeCustomerBalances(state.customers, state.sales, state.saleItems, state.payments, todayIso),
    [state.customers, state.sales, state.saleItems, state.payments, todayIso]
  );

  if (state.listenerError) throw state.listenerError;

  return {
    loading, overviewLoading, syncingHistory, hasLargeHistory, canEdit,
    hasTruncatedHistory: state.hasTruncatedHistory,
    refreshFullHistory: historyActions.refreshFullHistory,
    loadingPriceHistory: historyActions.loadingPriceHistory,
    loadIngredientPriceHistory: historyActions.loadIngredientPriceHistory,
    loadingOlderHistory: historyActions.loadingOlderHistory,
    loadOlderHistory: historyActions.loadOlderHistory,
    products: state.products, categories: state.categories, customUnits: state.customUnits,
    paymentMethods: state.paymentMethods, ingredients: state.ingredients,
    ingredientPriceHistory: state.ingredientPriceHistory, recipeItems: state.recipeItems,
    kitItems: state.kitItems, customers: state.customers, sales: state.sales,
    saleItems: state.saleItems, payments: state.payments, customerBalances,
    ...catalogMutations,
    ...productMutations,
    ...salesMutations,
  };
}
