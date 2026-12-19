/**
 * Serviço de criação de dados iniciais de demonstração quando a empresa está vazia.
 */
import { collection, doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '@/src/services/firebase';
import type { LedgerSessionCtx } from '@/src/services/ledger/ledgerTypes';
import { getTodayISODate } from '@/src/utils/ledger';
import {
  buildSampleCustomers,
  buildSampleProducts,
} from '@/src/utils/seed/sampleSeedCatalogData';
import { buildSampleTransactions } from '@/src/utils/seed/sampleSeedTransactions';

/** Semeia dados de demonstração apenas quando a empresa ainda não possui produtos nem clientes. */
export async function seedSampleDataRecords(ctx: LedgerSessionCtx): Promise<void> {
  if (ctx.maps.products.size > 0 || ctx.maps.customers.size > 0) return;

  const batch = writeBatch(db);
  const ts = serverTimestamp();
  const basePath = `workspaces/${ctx.workspaceId}`;

  const pRefs = [
    doc(collection(db, basePath, 'products')),
    doc(collection(db, basePath, 'products')),
    doc(collection(db, basePath, 'products')),
  ] as const;
  buildSampleProducts(ctx.uid, ts).forEach((payload, idx) => batch.set(pRefs[idx], payload));

  const cRefs = [
    doc(collection(db, basePath, 'customers')),
    doc(collection(db, basePath, 'customers')),
  ] as const;
  buildSampleCustomers(ctx.uid, ts).forEach((payload, idx) => batch.set(cRefs[idx], payload));

  const sRefs = [
    doc(collection(db, basePath, 'sales')),
    doc(collection(db, basePath, 'sales')),
  ] as const;
  const itemRefs = [
    doc(collection(db, basePath, 'saleItems')),
    doc(collection(db, basePath, 'saleItems')),
    doc(collection(db, basePath, 'saleItems')),
  ] as const;
  const payRef = doc(collection(db, basePath, 'payments'));

  const tx = buildSampleTransactions({
    ownerId: ctx.uid,
    today: getTodayISODate(),
    createdAt: ts,
    productIds: [pRefs[0].id, pRefs[1].id, pRefs[2].id],
    customerIds: [cRefs[0].id, cRefs[1].id],
    saleIds: [sRefs[0].id, sRefs[1].id],
  });

  tx.sales.forEach((payload, idx) => batch.set(sRefs[idx], payload));
  tx.saleItems.forEach((payload, idx) => batch.set(itemRefs[idx], payload));
  batch.set(payRef, tx.payment);

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${basePath}/seed`);
  }
}
