import {
  collection,
  documentId,
  limit,
  onSnapshot,
  orderBy,
  query,
  type DocumentData,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { createFirestoreError, db, OperationType } from '@/src/services/firebase';
import type { SubscriptionParams } from '@/src/services/ledger/ledgerTypes';
import type { SubscribedCollectionKey } from '@/src/services/ledger/subscriptions/collectionDescriptorMap';
import { paginateCollectionTail } from '@/src/services/ledger/subscriptions/pagedCollectionPaginator';
import {
  clearScheduledRetry,
  createSubscriptionRetryState,
  tryScheduleSubscriptionRetry,
} from '@/src/services/ledger/subscriptions/subscriptionRetry';
import { FIRESTORE_PAGE_SIZE, FIRESTORE_RECENT_LIMIT, mergeCollectionPage, upsertCollectionItems } from '@/src/utils/collectionSync';

export interface PagedCollectionListenerOptions {
  basePath: string;
  collectionName: SubscribedCollectionKey;
  recentOrderField: 'updatedAt' | 'createdAt';
  map: Map<string, { id: string }>;
  mapper: (d: QueryDocumentSnapshot<DocumentData>) => { id: string };
  emit: () => void;
  autoPaginate?: boolean;
  isDisposed: () => boolean;
  params: SubscriptionParams;
}

/** Configura os listeners `onSnapshot` (página 1 + recentes) e paginação de cauda de uma coleção. */
export function setupPagedCollectionSubscription(opts: PagedCollectionListenerOptions): () => void {
  const { params } = opts;
  const colPath = `${opts.basePath}/${opts.collectionName}`;
  const colRef = collection(db, opts.basePath, opts.collectionName);
  const qPage1 = query(colRef, orderBy(documentId()), limit(FIRESTORE_PAGE_SIZE));
  const qRecent = query(colRef, orderBy(opts.recentOrderField, 'desc'), limit(FIRESTORE_RECENT_LIMIT));

  let page1Ids = new Set<string>();
  let page1Loaded = false;
  let tailLoaded = false;
  let tailLoading = false;
  const retryState = createSubscriptionRetryState();
  let unsubPage1: (() => void) | null = null;
  let unsubRecent: (() => void) | null = null;

  const clearSubs = () => {
    unsubPage1?.();
    unsubPage1 = null;
    unsubRecent?.();
    unsubRecent = null;
  };

  const handleError = (err: unknown) => {
    if (opts.isDisposed()) return;
    const retried = tryScheduleSubscriptionRetry(retryState, err, clearSubs, () => {
      if (!opts.isDisposed()) attachSubs();
    });
    if (!retried) params.onError(createFirestoreError(err, OperationType.LIST, colPath));
  };

  const attachSubs = () => {
    clearSubs();
    unsubPage1 = onSnapshot(qPage1, (snap) => {
      if (opts.isDisposed()) return;
      page1Ids = mergeCollectionPage(opts.map, snap.docs.map(opts.mapper), page1Ids);
      page1Loaded = true;
      opts.emit();
      params.onCollectionLoaded(opts.collectionName);

      if (snap.docs.length !== FIRESTORE_PAGE_SIZE) return;
      if (!unsubRecent) {
        unsubRecent = onSnapshot(qRecent, (recentSnap) => {
          if (opts.isDisposed()) return;
          upsertCollectionItems(opts.map, recentSnap.docs.map(opts.mapper));
          if (page1Loaded) opts.emit();
        }, handleError);
      }
      const lastDoc = snap.docs[snap.docs.length - 1];
      if (opts.autoPaginate === false) {
        params.cursorsMap.set(opts.collectionName, lastDoc);
        params.onTruncatedHistory(true);
      } else if (!tailLoaded && !tailLoading) {
        tailLoading = true;
        void paginateCollectionTail({
          colRef, collectionPath: colPath, initialCursor: lastDoc, map: opts.map, mapper: opts.mapper,
          emit: opts.emit, isDisposed: opts.isDisposed, onTailSyncDelta: params.onTailSyncDelta, onError: params.onError,
        }).then((done) => { tailLoading = false; if (done) tailLoaded = true; });
      }
    }, handleError);
  };

  attachSubs();
  return () => { clearScheduledRetry(retryState); clearSubs(); };
}
