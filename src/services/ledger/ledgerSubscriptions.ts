/**
 * Orquestrador das assinaturas em tempo real das coleções da empresa no Firestore.
 */
import type { SubscriptionParams } from '@/src/services/ledger/ledgerTypes';
import {
  CORE_SUBSCRIPTION_CONFIGS,
  PRODUCTION_SUBSCRIPTION_CONFIGS,
  buildLedgerDescriptorMap,
  type CollectionSubscriptionConfig,
} from '@/src/services/ledger/subscriptions/collectionDescriptorMap';
import { setupPagedCollectionSubscription } from '@/src/services/ledger/subscriptions/pagedCollectionListener';

function attachCollectionGroupSubscriptions(
  params: SubscriptionParams,
  configs: CollectionSubscriptionConfig[]
): () => void {
  const basePath = `workspaces/${params.workspaceId}`;
  let cancelled = false;
  const isDisposed = () => cancelled || params.isStale();
  const descriptorByKey = buildLedgerDescriptorMap(params);

  const unsubs = configs.map((cfg) => {
    const desc = descriptorByKey[cfg.collectionName];
    return setupPagedCollectionSubscription({
      basePath,
      collectionName: cfg.collectionName,
      recentOrderField: cfg.recentOrderField,
      map: desc.map,
      mapper: desc.mapper,
      emit: desc.emit,
      autoPaginate: cfg.autoPaginate,
      isDisposed,
      params,
    });
  });

  return () => {
    cancelled = true;
    for (const unsub of unsubs) {
      unsub();
    }
  };
}

/**
 * Inscreve os listeners em tempo real da empresa ativa.
 * Quando `includeProductionCatalogs` é `false`, adia `ingredients`, `recipeItems` e `kitItems`
 * para economizar leituras enquanto o usuário opera apenas Visão Geral, Vendas ou Clientes.
 */
export function subscribeWorkspaceCollections(params: SubscriptionParams): () => void {
  const configs =
    params.includeProductionCatalogs === false
      ? CORE_SUBSCRIPTION_CONFIGS
      : [...CORE_SUBSCRIPTION_CONFIGS, ...PRODUCTION_SUBSCRIPTION_CONFIGS];

  return attachCollectionGroupSubscriptions(params, configs);
}

/** Inscreve sob demanda apenas as coleções de produção (`ingredients`, `recipeItems` e `kitItems`). */
export function subscribeProductionCatalogCollections(params: SubscriptionParams): () => void {
  return attachCollectionGroupSubscriptions(params, PRODUCTION_SUBSCRIPTION_CONFIGS);
}
