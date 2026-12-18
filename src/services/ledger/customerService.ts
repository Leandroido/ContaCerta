/**
 * Serviço de persistência para cadastro de clientes e registro de contato de cobrança no Firestore.
 */
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
  type DocumentData,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '@/src/services/firebase';
import { mapCustomerDoc } from '@/src/services/firestoreMappers';
import type { LedgerSessionCtx } from '@/src/services/ledger/ledgerTypes';
import type { Customer, CustomerInput } from '@/src/types/ledger';
import { BLUEPRINT_LIMITS, getTodayISODate, validateCustomerInput } from '@/src/utils/ledger';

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
    handleFirestoreError(error, OperationType.CREATE, `workspaces/${ctx.workspaceId}/customers/${ref.id}`);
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

/** Exclui o cadastro de um cliente. */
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

/** Registra a data do envio de cobrança no cadastro do cliente. */
export async function recordCustomerContactRecord(
  ctx: LedgerSessionCtx,
  customerId: string,
  contactDate: string = getTodayISODate(),
  note: string = 'Cobrança WhatsApp'
): Promise<void> {
  const customer = ctx.maps.customers.get(customerId);
  if (!customer) return;

  const trimmedNote = note.slice(0, BLUEPRINT_LIMITS.CUSTOMER_CONTACT_NOTE_MAX);
  try {
    await updateDoc(doc(db, 'workspaces', ctx.workspaceId, 'customers', customerId), {
      lastContactDate: contactDate,
      lastContactNote: trimmedNote,
      updatedAt: serverTimestamp(),
    });
    ctx.maps.customers.set(customerId, {
      ...customer,
      lastContactDate: contactDate,
      lastContactNote: trimmedNote,
      updatedAtMs: Date.now(),
    });
    ctx.emitters.customers();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `workspaces/${ctx.workspaceId}/customers/${customerId}`
    );
  }
}

/** Limpa o registro de cobrança do cadastro do cliente. */
export async function clearCustomerContactRecord(
  ctx: LedgerSessionCtx,
  customerId: string
): Promise<void> {
  const customer = ctx.maps.customers.get(customerId);
  if (!customer || (!customer.lastContactDate && !customer.lastContactNote)) return;

  try {
    await updateDoc(doc(db, 'workspaces', ctx.workspaceId, 'customers', customerId), {
      lastContactDate: deleteField(),
      lastContactNote: deleteField(),
      updatedAt: serverTimestamp(),
    });
    ctx.maps.customers.set(customerId, {
      ...customer,
      lastContactDate: undefined,
      lastContactNote: undefined,
      updatedAtMs: Date.now(),
    });
    ctx.emitters.customers();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `workspaces/${ctx.workspaceId}/customers/${customerId}`
    );
  }
}
