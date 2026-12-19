/**
 * Serviço de persistência para cadastro, edição, consulta e contato de clientes no Firestore.
 */
import { collection, doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '@/src/services/firebase';
import type { LedgerSessionCtx } from '@/src/services/ledger/ledgerTypes';
import type { CustomerInput } from '@/src/types/ledger';
import { validateCustomerInput } from '@/src/utils/ledger';

export {
  clearCustomerContactRecord,
  recordCustomerContactRecord,
} from '@/src/services/ledger/customers/customerContactService';
export {
  deleteCustomerRecord,
  resolveCustomerForSale,
} from '@/src/services/ledger/customers/customerLookupAndDelete';

/** Cria um novo cliente na empresa. */
export async function createCustomerRecord(
  ctx: LedgerSessionCtx,
  input: CustomerInput
): Promise<string> {
  const check = validateCustomerInput(input);
  if (!check.valid) throw new Error(check.errors[0]);

  const ref = doc(collection(db, 'workspaces', ctx.workspaceId, 'customers'));
  try {
    await setDoc(ref, {
      ownerId: ctx.uid,
      ...check.sanitized,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const now = Date.now();
    ctx.maps.customers.set(ref.id, {
      id: ref.id,
      ownerId: ctx.uid,
      ...check.sanitized,
      createdAtMs: now,
      updatedAtMs: now,
    });
    ctx.emitters.customers();
    return ref.id;
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `workspaces/${ctx.workspaceId}/customers/${ref.id}`
    );
  }
}

/** Atualiza os dados cadastrais de um cliente existente. */
export async function updateCustomerRecord(
  ctx: LedgerSessionCtx,
  customerId: string,
  input: CustomerInput
): Promise<void> {
  const check = validateCustomerInput(input);
  if (!check.valid) throw new Error(check.errors[0]);

  try {
    await updateDoc(doc(db, 'workspaces', ctx.workspaceId, 'customers', customerId), {
      ...check.sanitized,
      updatedAt: serverTimestamp(),
    });
    const existing = ctx.maps.customers.get(customerId);
    if (existing) {
      ctx.maps.customers.set(customerId, {
        ...existing,
        ...check.sanitized,
        updatedAtMs: Date.now(),
      });
      ctx.emitters.customers();
    }
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `workspaces/${ctx.workspaceId}/customers/${customerId}`
    );
  }
}
