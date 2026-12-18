/**
 * Contratos compartilhados entre `useLedgerData` e seus sub-hooks internos.
 */
import type React from 'react';
import type { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import type { LedgerCollectionKey } from '@/src/services/firestoreMappers';
import type { LedgerEmitters, LedgerMaps } from '@/src/services/ledgerService';

export interface LedgerSubscriptionControls {
  loadedFlags: Record<LedgerCollectionKey, boolean>;
  mapsRef: React.MutableRefObject<LedgerMaps>;
  collectionCursorsRef: React.MutableRefObject<Map<string, QueryDocumentSnapshot<DocumentData>>>;
  loadedIngredientHistoryIdsRef: React.MutableRefObject<Set<string>>;
  emitters: LedgerEmitters;
  emitAll: () => void;
  resetTracking: () => void;
  clearAllCollections: () => void;
  setLoadedFlags: React.Dispatch<React.SetStateAction<Record<LedgerCollectionKey, boolean>>>;
  setTailSyncCount: React.Dispatch<React.SetStateAction<number>>;
  setHasTruncatedHistory: React.Dispatch<React.SetStateAction<boolean>>;
  setListenerError: React.Dispatch<React.SetStateAction<Error | null>>;
}
