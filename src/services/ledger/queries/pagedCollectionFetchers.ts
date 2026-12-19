/**
 * Utilitários genéricos de paginação por `documentId()` para coleções do livro-razão no Firestore.
 */
import {
  collection,
  documentId,
  getDocs,
  limit,
  orderBy,
  query,
  startAfter,
  type DocumentData,
  type Query,
  type QueryDocumentSnapshot,
  type QuerySnapshot,
} from 'firebase/firestore';
import { db } from '@/src/services/firebase';
import type { LedgerCollectionKey } from '@/src/services/firestoreMappers';
import {
  FIRESTORE_MAX_PAGES,
  FIRESTORE_PAGE_SIZE,
  upsertCollectionItems,
} from '@/src/utils/collectionSync';

/**
 * Percorre todas as páginas de uma subcoleção da empresa até atingir o fim dos documentos ou o limite máximo de páginas.
 */
export async function fetchAllCollectionPages<T extends { id: string }>(
  basePath: string,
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
    for (const docSnap of snap.docs) {
      const item = mapper(docSnap);
      nextMap.set(item.id, item);
    }
    if (snap.docs.length < FIRESTORE_PAGE_SIZE) break;
    cursor = snap.docs[snap.docs.length - 1];
  }

  return nextMap;
}

/**
 * Carrega a página seguinte de uma coleção já assinada com cursor truncado e atualiza o mapa local.
 */
export async function loadOlderCollectionPage<T extends { id: string }>(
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
  upsertCollectionItems(map, nextSnap.docs.map(mapper));
  emit();

  if (nextSnap.docs.length < FIRESTORE_PAGE_SIZE) {
    cursorsMap.delete(name);
  } else {
    cursorsMap.set(name, nextSnap.docs[nextSnap.docs.length - 1]);
  }
}
