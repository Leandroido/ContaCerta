import { doc, serverTimestamp } from 'firebase/firestore';
import { db } from '@/src/services/firebase';
import {
  commitChunkedOps,
  type LedgerBatchOp,
  type LedgerCollectionKey,
} from '@/src/services/firestoreMappers';

const APPEND_ONLY_COLLECTIONS = new Set<LedgerCollectionKey>([
  'saleItems',
  'payments',
  'ingredientPriceHistory',
]);

export interface RestoreWaveCounters {
  importedCount: number;
  updatedCount: number;
  skippedCount: number;
}

/**
 * Executa uma onda de restauração de coleção no Firestore em lotes atômicos,
 * sincronizando o mapa em memória apenas após confirmação do commit.
 */
export async function executeRestoreWave<T extends { id: string }>(opts: {
  basePath: string;
  uid: string;
  now: number;
  mode: 'skip_existing' | 'update_existing';
  colName: LedgerCollectionKey;
  items: T[];
  existingMap: Map<string, T>;
  toPayload: (item: T, isUpdate: boolean) => Record<string, unknown>;
  hasUpdatedAt?: boolean;
  changedCollections: Set<LedgerCollectionKey>;
  counters: RestoreWaveCounters;
}): Promise<void> {
  const { hasUpdatedAt = true } = opts;
  const ops: LedgerBatchOp[] = [];
  const localUpdates: T[] = [];

  for (const item of opts.items) {
    const existing = opts.existingMap.get(item.id);
    if (existing && opts.mode === 'skip_existing') {
      opts.counters.skippedCount += 1;
      continue;
    }

    const ref = doc(db, opts.basePath, opts.colName, item.id);
    if (existing && opts.mode === 'update_existing') {
      ops.push({ kind: 'update', ref, data: { ...opts.toPayload(item, true), updatedAt: serverTimestamp() } });
      localUpdates.push({
        ...item,
        ownerId: (existing as { ownerId?: string }).ownerId ?? opts.uid,
        createdAtMs: (existing as { createdAtMs?: number }).createdAtMs ?? opts.now,
        ...(hasUpdatedAt ? { updatedAtMs: opts.now } : {}),
      } as T);
      opts.counters.updatedCount += 1;
    } else {
      const docData: Record<string, unknown> = {
        ownerId: opts.uid,
        ...opts.toPayload(item, false),
        createdAt: serverTimestamp(),
      };
      if (!APPEND_ONLY_COLLECTIONS.has(opts.colName)) docData.updatedAt = serverTimestamp();
      ops.push({ kind: 'set', ref, data: docData });
      localUpdates.push({
        ...item,
        ownerId: opts.uid,
        createdAtMs: opts.now,
        ...(hasUpdatedAt ? { updatedAtMs: opts.now } : {}),
      } as T);
      opts.counters.importedCount += 1;
    }
  }

  if (ops.length > 0) {
    await commitChunkedOps(ops);
    for (const localItem of localUpdates) opts.existingMap.set(localItem.id, localItem);
    opts.changedCollections.add(opts.colName);
  }
}
