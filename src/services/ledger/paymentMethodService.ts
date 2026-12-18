/**
 * Serviço de persistência para formas de pagamento configuráveis da empresa.
 */
import { collection, deleteDoc, doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '@/src/services/firebase';
import type { LedgerSessionCtx } from '@/src/services/ledger/ledgerTypes';
import type { WorkspacePaymentMethod, WorkspacePaymentMethodInput } from '@/src/types/ledger';
import { validatePaymentMethodInput } from '@/src/utils/ledger';

/** Cria uma nova forma de pagamento da empresa. */
export async function createPaymentMethodRecord(
  ctx: LedgerSessionCtx,
  input: WorkspacePaymentMethodInput
): Promise<WorkspacePaymentMethod> {
  const check = validatePaymentMethodInput(input, Array.from(ctx.maps.paymentMethods.values()));
  if (!check.valid) throw new Error(check.errors[0]);

  const basePath = `workspaces/${ctx.workspaceId}`;
  const ref = doc(collection(db, basePath, 'paymentMethods'));
  try {
    await setDoc(ref, {
      ownerId: ctx.uid,
      code: check.sanitized.code,
      label: check.sanitized.label,
      active: check.sanitized.active,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const now = Date.now();
    const created: WorkspacePaymentMethod = {
      id: ref.id,
      ownerId: ctx.uid,
      code: check.sanitized.code,
      label: check.sanitized.label,
      active: check.sanitized.active,
      createdAtMs: now,
      updatedAtMs: now,
    };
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
  const existing = ctx.maps.paymentMethods.get(methodId);
  if (!existing) throw new Error('Forma de pagamento não encontrada.');

  const check = validatePaymentMethodInput(
    input,
    Array.from(ctx.maps.paymentMethods.values()),
    methodId
  );
  if (!check.valid) throw new Error(check.errors[0]);

  if (existing.code !== check.sanitized.code) {
    const hasHistoricalPayments = Array.from(ctx.maps.payments.values()).some(
      (p) => p.method === existing.code
    );
    if (hasHistoricalPayments) {
      throw new Error(
        'O código desta forma de pagamento não pode ser alterado porque já existem pagamentos registrados com ele; edite apenas o nome de exibição.'
      );
    }
  }

  const basePath = `workspaces/${ctx.workspaceId}`;
  try {
    await updateDoc(doc(db, basePath, 'paymentMethods', methodId), {
      code: check.sanitized.code,
      label: check.sanitized.label,
      active: check.sanitized.active,
      updatedAt: serverTimestamp(),
    });
    ctx.maps.paymentMethods.set(methodId, {
      ...existing,
      code: check.sanitized.code,
      label: check.sanitized.label,
      active: check.sanitized.active,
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
