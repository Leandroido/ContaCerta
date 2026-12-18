import {
  doc,
  Timestamp,
  writeBatch,
  type DocumentData,
  type DocumentReference,
} from 'firebase/firestore';
import { db } from '@/src/services/firebase';

/** Chaves válidas das coleções sincronizadas do livro-razão. */
export type LedgerCollectionKey =
  | 'products'
  | 'categories'
  | 'customUnits'
  | 'paymentMethods'
  | 'ingredients'
  | 'ingredientPriceHistory'
  | 'recipeItems'
  | 'kitItems'
  | 'customers'
  | 'sales'
  | 'saleItems'
  | 'payments';

/** Operação unitária suportada pelo commit em lotes do Firestore. */
export type LedgerBatchOp =
  | { kind: 'update'; ref: DocumentReference<DocumentData>; data: Record<string, unknown> }
  | { kind: 'set'; ref: DocumentReference<DocumentData>; data: Record<string, unknown> }
  | { kind: 'delete'; ref: DocumentReference<DocumentData> };

/** Executa gravações e exclusões em lotes de até 400 operações por commit. */
export async function commitChunkedOps(ops: LedgerBatchOp[]): Promise<void> {
  for (let i = 0; i < ops.length; i += 400) {
    const chunk = ops.slice(i, i + 400);
    const batch = writeBatch(db);
    for (const op of chunk) {
      if (op.kind === 'update') {
        batch.update(op.ref, op.data);
      } else if (op.kind === 'set') {
        batch.set(op.ref, op.data);
      } else {
        batch.delete(op.ref);
      }
    }
    await batch.commit();
  }
}

/** Constrói referência de documento dentro do caminho base da empresa. */
export function ledgerDocRef(
  basePath: string,
  collectionName: string,
  id: string
): DocumentReference<DocumentData> {
  return doc(db, basePath, collectionName, id);
}

/** Converte Timestamp do Firestore (ou objeto compatível) em epoch millis. */
export function timestampToMs(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (
    val &&
    typeof val === 'object' &&
    'toMillis' in val &&
    typeof (val as { toMillis: () => number }).toMillis === 'function'
  ) {
    return (val as { toMillis: () => number }).toMillis();
  }
  return Date.now();
}
