/**
 * Serviço de busca sob demanda e exclusão de clientes no Firestore.
 */
import {
  deleteDoc,
  doc,
  getDoc,
  type DocumentData,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '@/src/services/firebase';
import { mapCustomerDoc } from '@/src/services/firestoreMappers';
import type { LedgerSessionCtx } from '@/src/services/ledger/ledgerTypes';
import type { Customer } from '@/src/types/ledger';

/** Localiza o cliente no cache local ou busca sob demanda no Firestore para emissão de venda. */
export async function resolveCustomerForSale(
  ctx: LedgerSessionCtx,
  customerId: string
): Promise<Customer | null> {
  const fromState = ctx.maps.customers.get(customerId);
  if (fromState) return fromState;
  try {
    const snap = await getDoc(doc(db, 'workspaces', ctx.workspaceId, 'customers', customerId));
    if (!snap.exists()) return null;
    const loaded = mapCustomerDoc(snap as unknown as QueryDocumentSnapshot<DocumentData>);
    ctx.maps.customers.set(loaded.id, loaded);
    ctx.emitters.customers();
    return loaded;
  } catch {
    return null;
  }
}

/** Exclui o cadastro de um cliente na empresa ativa. */
export async function deleteCustomerRecord(
  ctx: LedgerSessionCtx,
  customerId: string
): Promise<void> {
  try {
    await deleteDoc(doc(db, 'workspaces', ctx.workspaceId, 'customers', customerId));
    ctx.maps.customers.delete(customerId);
    ctx.emitters.customers();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.DELETE,
      `workspaces/${ctx.workspaceId}/customers/${customerId}`
    );
  }
}
