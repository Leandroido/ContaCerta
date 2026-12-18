import type { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import {
  mapCategoryDoc,
  mapCustomerDoc,
  mapCustomUnitDoc,
  mapIngredientDoc,
  mapKitItemDoc,
  mapPaymentDoc,
  mapPaymentMethodDoc,
  mapProductDoc,
  mapRecipeItemDoc,
  mapSaleDoc,
  mapSaleItemDoc,
  type LedgerCollectionKey,
} from '@/src/services/firestoreMappers';
import type { SubscriptionParams } from '@/src/services/ledger/ledgerTypes';

export type SubscribedCollectionKey = Exclude<LedgerCollectionKey, 'ingredientPriceHistory'>;

export interface CollectionSubscriptionConfig {
  collectionName: SubscribedCollectionKey;
  recentOrderField: 'updatedAt' | 'createdAt';
  autoPaginate?: boolean;
}

export interface CollectionDescriptor {
  map: Map<string, { id: string }>;
  mapper: (d: QueryDocumentSnapshot<DocumentData>) => { id: string };
  emit: () => void;
}

export const CORE_SUBSCRIPTION_CONFIGS: CollectionSubscriptionConfig[] = [
  { collectionName: 'products', recentOrderField: 'updatedAt' },
  { collectionName: 'categories', recentOrderField: 'updatedAt' },
  { collectionName: 'customUnits', recentOrderField: 'updatedAt' },
  { collectionName: 'paymentMethods', recentOrderField: 'updatedAt' },
  { collectionName: 'customers', recentOrderField: 'updatedAt' },
  { collectionName: 'sales', recentOrderField: 'updatedAt', autoPaginate: false },
  { collectionName: 'saleItems', recentOrderField: 'createdAt', autoPaginate: false },
  { collectionName: 'payments', recentOrderField: 'createdAt', autoPaginate: false },
];

export const PRODUCTION_SUBSCRIPTION_CONFIGS: CollectionSubscriptionConfig[] = [
  { collectionName: 'ingredients', recentOrderField: 'updatedAt' },
  { collectionName: 'recipeItems', recentOrderField: 'updatedAt' },
  { collectionName: 'kitItems', recentOrderField: 'updatedAt' },
];

/**
 * Monta o mapa de descritores (armazenamento local, mapper Firestore e emissor)
 * indexado pelo nome da coleção do workspace.
 */
export function buildLedgerDescriptorMap(
  params: SubscriptionParams
): Record<SubscribedCollectionKey, CollectionDescriptor> {
  const wrap = <T extends { id: string }>(
    map: Map<string, T>,
    mapper: (d: QueryDocumentSnapshot<DocumentData>) => T,
    emit: () => void
  ): CollectionDescriptor => ({
    map: map as Map<string, { id: string }>,
    mapper: mapper as (d: QueryDocumentSnapshot<DocumentData>) => { id: string },
    emit,
  });

  return {
    products: wrap(params.maps.products, mapProductDoc, params.emitters.products),
    categories: wrap(params.maps.categories, mapCategoryDoc, params.emitters.categories),
    customUnits: wrap(params.maps.customUnits, mapCustomUnitDoc, params.emitters.customUnits),
    paymentMethods: wrap(params.maps.paymentMethods, mapPaymentMethodDoc, params.emitters.paymentMethods),
    ingredients: wrap(params.maps.ingredients, mapIngredientDoc, params.emitters.ingredients),
    recipeItems: wrap(params.maps.recipeItems, mapRecipeItemDoc, params.emitters.recipeItems),
    kitItems: wrap(params.maps.kitItems, mapKitItemDoc, params.emitters.kitItems),
    customers: wrap(params.maps.customers, mapCustomerDoc, params.emitters.customers),
    sales: wrap(params.maps.sales, mapSaleDoc, params.emitters.sales),
    saleItems: wrap(params.maps.saleItems, mapSaleItemDoc, params.emitters.saleItems),
    payments: wrap(params.maps.payments, mapPaymentDoc, params.emitters.payments),
  };
}
