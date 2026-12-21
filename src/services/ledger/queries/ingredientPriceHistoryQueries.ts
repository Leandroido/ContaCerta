/**
 * Serviço de consulta sob demanda do histórico de preços de ingredientes no Firestore.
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
import { mapIngredientPriceHistoryDoc } from '@/src/services/firestoreMappers';
import type { IngredientPriceHistoryEntry } from '@/src/types/ledger';
import { FIRESTORE_MAX_PAGES, FIRESTORE_PAGE_SIZE } from '@/src/utils/collectionSync';

/** Busca o histórico de preços de um ingrediente específico ou de toda a empresa sob demanda. */
export async function fetchIngredientPriceHistoryEntries(
  workspaceId: string,
  ingredientId?: string
): Promise<IngredientPriceHistoryEntry[]> {
  const basePath = `workspaces/${workspaceId}`;
  const colRef = collection(db, basePath, 'ingredientPriceHistory');

  try {
    if (ingredientId) {
      const snap = await getDocs(
        query(colRef, where('ingredientId', '==', ingredientId), limit(FIRESTORE_PAGE_SIZE))
      );
      return snap.docs.map(mapIngredientPriceHistoryDoc);
    }

    const entries: IngredientPriceHistoryEntry[] = [];
    let cursor: QueryDocumentSnapshot<DocumentData> | null = null;
    for (let page = 0; page < FIRESTORE_MAX_PAGES; page += 1) {
      const pagedQuery: Query<DocumentData> = cursor
        ? query(colRef, orderBy(documentId()), startAfter(cursor), limit(FIRESTORE_PAGE_SIZE))
        : query(colRef, orderBy(documentId()), limit(FIRESTORE_PAGE_SIZE));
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
