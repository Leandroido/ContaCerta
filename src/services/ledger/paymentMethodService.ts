/**
 * Serviço de persistência para formas de pagamento configuráveis da empresa.
 */
import { collection, deleteDoc, doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '@/src/services/firebase';
import type { LedgerSessionCtx } from '@/src/services/ledger/ledgerTypes';
import type { WorkspacePaymentMethod, WorkspacePaymentMethodInput } from '@/src/types/ledger';
import {
  assertValidPaymentMethodCreate,
  assertValidPaymentMethodUpdate,
  buildCreatedPaymentMethod,
} from '@/src/utils/paymentMethodHelpers';

/** Cria uma nova forma de pagamento da empresa. */
export async function createPaymentMethodRecord(
  ctx: LedgerSessionCtx,
  input: WorkspacePaymentMethodInput
): Promise<WorkspacePaymentMethod> {
  const sanitized = assertValidPaymentMethodCreate(input, ctx.maps.paymentMethods.values());
  const basePath = `workspaces/${ctx.workspaceId}`;
  const ref = doc(collection(db, basePath, 'paymentMethods'));

  try {
    await setDoc(ref, {
      ownerId: ctx.uid,
      ...sanitized,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const created = buildCreatedPaymentMethod(ref.id, ctx.uid, sanitized, Date.now());
    ctx.maps.paymentMethods.set(ref.id, created);
    ctx.emitters.paymentMethods();
    return created;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${basePath}/paymentMethods/${ref.id}`);
  }
}

/** Atualiza uma forma de pagamento preservando integridade histórica de código. */
export async function updatePaymentMethodRecord(
  ctx: LedgerSessionCtx,
  methodId: string,
  input: WorkspacePaymentMethodInput
): Promise<void> {
  const { existing, sanitized } = assertValidPaymentMethodUpdate(
    methodId,
    input,
    ctx.maps.paymentMethods,
    ctx.maps.payments.values()
  );

  const basePath = `workspaces/${ctx.workspaceId}`;
  try {
    await updateDoc(doc(db, basePath, 'paymentMethods', methodId), {
      ...sanitized,
      updatedAt: serverTimestamp(),
    });
    ctx.maps.paymentMethods.set(methodId, {
      ...existing,
      ...sanitized,
      updatedAtMs: Date.now(),
    });
    ctx.emitters.paymentMethods();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${basePath}/paymentMethods/${methodId}`);
  }
}

/** Remove uma forma de pagamento da empresa. */
export async function deletePaymentMethodRecord(
  ctx: LedgerSessionCtx,
  methodId: string
): Promise<void> {
  const existing = ctx.maps.paymentMethods.get(methodId);
  if (!existing) return;

  const basePath = `workspaces/${ctx.workspaceId}`;
  try {
    await deleteDoc(doc(db, basePath, 'paymentMethods', methodId));
    ctx.maps.paymentMethods.delete(methodId);
    ctx.emitters.paymentMethods();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${basePath}/paymentMethods/${methodId}`);
  }
}
