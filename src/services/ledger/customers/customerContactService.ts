/**
 * Serviço de registro e limpeza do último contato de cobrança no cadastro de clientes.
 */
import { deleteField, doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '@/src/services/firebase';
import type { LedgerSessionCtx } from '@/src/services/ledger/ledgerTypes';
import { BLUEPRINT_LIMITS, getTodayISODate } from '@/src/utils/ledger';

/** Registra a data e nota resumida do envio de cobrança no cadastro do cliente. */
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

/** Remove os campos de registro de cobrança do cadastro do cliente após quitação ou ajuste. */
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
