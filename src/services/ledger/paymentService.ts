/**
 * Serviço de persistência para registro e exclusão de pagamentos no Firestore.
 */
import { collection, deleteDoc, doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '@/src/services/firebase';
import { clearCustomerContactRecord } from '@/src/services/ledger/customerService';
import type { LedgerSessionCtx } from '@/src/services/ledger/ledgerTypes';
import type { PaymentInput } from '@/src/types/ledger';
import { validatePaymentInput } from '@/src/utils/ledger';

/** Registra um pagamento/abatimento de cliente e limpa o registro de cobrança do cliente. */
export async function createPaymentRecord(
  ctx: LedgerSessionCtx,
  input: PaymentInput
): Promise<void> {
  const configuredMethods = Array.from(ctx.maps.paymentMethods.values());
  const check = validatePaymentInput(input, configuredMethods.length > 0 ? configuredMethods : undefined);
  if (!check.valid) throw new Error(check.errors[0]);

  const ref = doc(collection(db, 'workspaces', ctx.workspaceId, 'payments'));
  try {
    await setDoc(ref, {
      ownerId: ctx.uid,
      ...check.sanitized,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `workspaces/${ctx.workspaceId}/payments/${ref.id}`);
  }

  // Ao registrar o pagamento, limpa o registro de data de cobrança do cliente se existente
  await clearCustomerContactRecord(ctx, check.sanitized.customerId);
}

/** Exclui um registro de pagamento. */
export async function deletePaymentRecord(
  ctx: LedgerSessionCtx,
  paymentId: string
): Promise<void> {
  try {
    await deleteDoc(doc(db, 'workspaces', ctx.workspaceId, 'payments', paymentId));
    ctx.maps.payments.delete(paymentId);
    ctx.emitters.payments();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `workspaces/${ctx.workspaceId}/payments/${paymentId}`);
  }
}
