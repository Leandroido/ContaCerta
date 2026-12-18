/**
 * Serviço de leituras completas e paginação sob demanda do histórico do livro-razão no Firestore.
 */
import {
  collection,
  documentId,
  getDocs,
  limit,
  orderBy,
  query,
  startAfter,
  where,
  type DocumentData,
  type Query,
  type QueryDocumentSnapshot,
  type QuerySnapshot,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '@/src/services/firebase';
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
  type LedgerCollectionKey,
} from '@/src/services/firestoreMappers';
import type { LedgerEmitters, LedgerMaps } from '@/src/services/ledger/ledgerTypes';
import type { IngredientPriceHistoryEntry } from '@/src/types/ledger';
import {
  FIRESTORE_MAX_PAGES,
  FIRESTORE_PAGE_SIZE,
  upsertCollectionItems,
} from '@/src/utils/collectionSync';

/** Busca todas as páginas de todas as coleções da empresa para sincronização completa ou backup. */
export async function fetchAllLedgerMaps(workspaceId: string): Promise<LedgerMaps> {
  const basePath = `workspaces/${workspaceId}`;

  async function fetchAllPagesFor<T extends { id: string }>(
    collectionName: LedgerCollectionKey,
    mapper: (d: QueryDocumentSnapshot<DocumentData>) => T
  ): Promise<Map<string, T>> {
    const nextMap = new Map<string, T>();
    const colRef = collection(db, basePath, collectionName);
    let cursor: QueryDocumentSnapshot<DocumentData> | null = null;
    for (let page = 0; page < FIRESTORE_MAX_PAGES; page += 1) {
      const pagedQuery: Query<DocumentData> = cursor
        ? query(colRef, orderBy(documentId()), startAfter(cursor), limit(FIRESTORE_PAGE_SIZE))
        : query(colRef, orderBy(documentId()), limit(FIRESTORE_PAGE_SIZE));
      const snap: QuerySnapshot<DocumentData> = await getDocs(pagedQuery);
      for (const d of snap.docs) {
        const item = mapper(d);
        nextMap.set(item.id, item);
      }
      if (snap.docs.length < FIRESTORE_PAGE_SIZE) break;
      cursor = snap.docs[snap.docs.length - 1];
    }
    return nextMap;
  }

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
      fetchAllPagesFor('products', mapProductDoc),
      fetchAllPagesFor('categories', mapCategoryDoc),
      fetchAllPagesFor('customUnits', mapCustomUnitDoc),
      fetchAllPagesFor('paymentMethods', mapPaymentMethodDoc),
      fetchAllPagesFor('ingredients', mapIngredientDoc),
      fetchAllPagesFor('ingredientPriceHistory', mapIngredientPriceHistoryDoc),
      fetchAllPagesFor('recipeItems', mapRecipeItemDoc),
      fetchAllPagesFor('kitItems', mapKitItemDoc),
      fetchAllPagesFor('customers', mapCustomerDoc),
      fetchAllPagesFor('sales', mapSaleDoc),
      fetchAllPagesFor('saleItems', mapSaleItemDoc),
      fetchAllPagesFor('payments', mapPaymentDoc),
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

/** Busca o histórico de preços de um ingrediente específico ou de toda a empresa sob demanda. */
export async function fetchIngredientPriceHistoryEntries(
  workspaceId: string,
  ingredientId?: string
): Promise<IngredientPriceHistoryEntry[]> {
  const basePath = `workspaces/${workspaceId}`;
  try {
    if (ingredientId) {
      const histQuery = query(
        collection(db, basePath, 'ingredientPriceHistory'),
        where('ingredientId', '==', ingredientId)
      );
      const snap = await getDocs(histQuery);
      return snap.docs.map(mapIngredientPriceHistoryDoc);
    }

    const entries: IngredientPriceHistoryEntry[] = [];
    let cursor: QueryDocumentSnapshot<DocumentData> | null = null;
    while (true) {
      const pagedQuery: Query<DocumentData> = cursor
        ? query(
            collection(db, basePath, 'ingredientPriceHistory'),
            orderBy(documentId()),
            startAfter(cursor),
            limit(FIRESTORE_PAGE_SIZE)
          )
        : query(
            collection(db, basePath, 'ingredientPriceHistory'),
            orderBy(documentId()),
            limit(FIRESTORE_PAGE_SIZE)
          );
      const snap: QuerySnapshot<DocumentData> = await getDocs(pagedQuery);
      entries.push(...snap.docs.map(mapIngredientPriceHistoryDoc));
      if (snap.docs.length < FIRESTORE_PAGE_SIZE) break;
      cursor = snap.docs[snap.docs.length - 1];
    }
    return entries;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `${basePath}/ingredientPriceHistory`);
  }
}

async function loadOlderCollectionPage<T extends { id: string }>(
  basePath: string,
  name: LedgerCollectionKey,
  map: Map<string, T>,
  mapper: (d: QueryDocumentSnapshot<DocumentData>) => T,
  emit: () => void,
  cursorsMap: Map<string, QueryDocumentSnapshot<DocumentData>>
): Promise<void> {
  const cursor = cursorsMap.get(name);
  if (!cursor) return;

  const nextQuery: Query<DocumentData> = query(
    collection(db, basePath, name),
    orderBy(documentId()),
    startAfter(cursor),
    limit(FIRESTORE_PAGE_SIZE)
  );
  const nextSnap: QuerySnapshot<DocumentData> = await getDocs(nextQuery);
  const mapped = nextSnap.docs.map(mapper);
  upsertCollectionItems(map, mapped);
  emit();

  if (nextSnap.docs.length < FIRESTORE_PAGE_SIZE) {
    cursorsMap.delete(name);
  } else {
    cursorsMap.set(name, nextSnap.docs[nextSnap.docs.length - 1]);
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
