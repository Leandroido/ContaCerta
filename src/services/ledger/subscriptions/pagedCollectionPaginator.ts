import {
  documentId,
  getDocs,
  limit,
  orderBy,
  query,
  startAfter,
  type CollectionReference,
  type DocumentData,
  type Query,
  type QueryDocumentSnapshot,
  type QuerySnapshot,
} from 'firebase/firestore';
import { createFirestoreError, OperationType } from '@/src/services/firebase';
import {
  FIRESTORE_MAX_PAGES,
  FIRESTORE_PAGE_SIZE,
  upsertCollectionItems,
} from '@/src/utils/collectionSync';

export interface PaginateTailParams<T extends { id: string }> {
  colRef: CollectionReference<DocumentData>;
  collectionPath: string;
  initialCursor: QueryDocumentSnapshot<DocumentData>;
  map: Map<string, T>;
  mapper: (d: QueryDocumentSnapshot<DocumentData>) => T;
  emit: () => void;
  isDisposed: () => boolean;
  onTailSyncDelta: (delta: number) => void;
  onError: (err: Error) => void;
}

/**
 * Busca sequencialmente as páginas restantes de uma coleção além da primeira página,
 * respeitando `FIRESTORE_MAX_PAGES` e sinalizando progresso via `onTailSyncDelta`.
 * Retorna `true` quando toda a cauda disponível foi carregada.
 */
export async function paginateCollectionTail<T extends { id: string }>(
  params: PaginateTailParams<T>
): Promise<boolean> {
  if (params.isDisposed()) return false;
  params.onTailSyncDelta(1);

  let cursor: QueryDocumentSnapshot<DocumentData> | null = params.initialCursor;
  let pageCount = 1;

  try {
    while (cursor && pageCount < FIRESTORE_MAX_PAGES) {
      pageCount += 1;
      const nextQuery: Query<DocumentData> = query(
        params.colRef,
        orderBy(documentId()),
        startAfter(cursor),
        limit(FIRESTORE_PAGE_SIZE)
      );
      const nextSnap: QuerySnapshot<DocumentData> = await getDocs(nextQuery);
      if (params.isDisposed()) return false;

      const mapped = nextSnap.docs.map(params.mapper);
      upsertCollectionItems(params.map, mapped);
      params.emit();

      if (nextSnap.docs.length < FIRESTORE_PAGE_SIZE) break;
      cursor = nextSnap.docs[nextSnap.docs.length - 1];
    }
    return true;
  } catch (err) {
    if (!params.isDisposed()) {
      params.onError(createFirestoreError(err, OperationType.LIST, params.collectionPath));
    }
    return false;
  } finally {
    if (!params.isDisposed()) {
      params.onTailSyncDelta(-1);
    }
  }
}
