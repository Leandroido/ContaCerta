/**
 * Serviço de leituras completas e paginação sob demanda do histórico do livro-razão no Firestore.
 */
import type { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import { handleFirestoreError, OperationType } from '@/src/services/firebase';
import {
  mapCategoryDoc,
  mapCustomerDoc,
  mapCustomUnitDoc,
  mapIngredientDoc,
  mapIngredientPriceHistoryDoc,
  mapKitItemDoc,
  mapPaymentDoc,
  mapPaymentMethodDoc,
  mapProductDoc,
  mapRecipeItemDoc,
  mapSaleDoc,
  mapSaleItemDoc,
} from '@/src/services/firestoreMappers';
import type { LedgerEmitters, LedgerMaps } from '@/src/services/ledger/ledgerTypes';
import {
  fetchAllCollectionPages,
  loadOlderCollectionPage,
} from '@/src/services/ledger/queries/pagedCollectionFetchers';

export { fetchIngredientPriceHistoryEntries } from '@/src/services/ledger/queries/ingredientPriceHistoryQueries';

/** Busca todas as páginas de todas as coleções da empresa para sincronização completa ou backup. */
export async function fetchAllLedgerMaps(workspaceId: string): Promise<LedgerMaps> {
  const basePath = `workspaces/${workspaceId}`;

  try {
    const [
      products,
      categories,
      customUnits,
      paymentMethods,
      ingredients,
      ingredientPriceHistory,
      recipeItems,
      kitItems,
      customers,
      sales,
      saleItems,
      payments,
    ] = await Promise.all([
      fetchAllCollectionPages(basePath, 'products', mapProductDoc),
      fetchAllCollectionPages(basePath, 'categories', mapCategoryDoc),
      fetchAllCollectionPages(basePath, 'customUnits', mapCustomUnitDoc),
      fetchAllCollectionPages(basePath, 'paymentMethods', mapPaymentMethodDoc),
      fetchAllCollectionPages(basePath, 'ingredients', mapIngredientDoc),
      fetchAllCollectionPages(basePath, 'ingredientPriceHistory', mapIngredientPriceHistoryDoc),
      fetchAllCollectionPages(basePath, 'recipeItems', mapRecipeItemDoc),
      fetchAllCollectionPages(basePath, 'kitItems', mapKitItemDoc),
      fetchAllCollectionPages(basePath, 'customers', mapCustomerDoc),
      fetchAllCollectionPages(basePath, 'sales', mapSaleDoc),
      fetchAllCollectionPages(basePath, 'saleItems', mapSaleItemDoc),
      fetchAllCollectionPages(basePath, 'payments', mapPaymentDoc),
    ]);

    return {
      products,
      categories,
      customUnits,
      paymentMethods,
      ingredients,
      ingredientPriceHistory,
      recipeItems,
      kitItems,
      customers,
      sales,
      saleItems,
      payments,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `${basePath}/full-history`);
  }
}

/** Carrega a próxima página de vendas, itens vendidos e pagamentos antigos quando houver histórico truncado. */
export async function loadOlderPagedHistory(
  workspaceId: string,
  maps: LedgerMaps,
  emitters: Pick<LedgerEmitters, 'sales' | 'saleItems' | 'payments'>,
  cursorsMap: Map<string, QueryDocumentSnapshot<DocumentData>>
): Promise<boolean> {
  const basePath = `workspaces/${workspaceId}`;

  await loadOlderCollectionPage(basePath, 'sales', maps.sales, mapSaleDoc, emitters.sales, cursorsMap);
  await loadOlderCollectionPage(basePath, 'saleItems', maps.saleItems, mapSaleItemDoc, emitters.saleItems, cursorsMap);
  await loadOlderCollectionPage(basePath, 'payments', maps.payments, mapPaymentDoc, emitters.payments, cursorsMap);

  return cursorsMap.size > 0;
}
