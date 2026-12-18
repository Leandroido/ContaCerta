/**
 * Criação de produtos simples ou avulsos no Firestore.
 */
import { collection, doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '@/src/services/firebase';
import type { LedgerSessionCtx } from '@/src/services/ledger/ledgerTypes';
import type { ProductInput } from '@/src/types/ledger';
import { validateProductInput } from '@/src/utils/ledger';

/** Cria um novo produto simples ou avulso na empresa. */
export async function createProductRecord(
  ctx: LedgerSessionCtx,
  input: ProductInput
): Promise<string> {
  const check = validateProductInput({
    ...input,
    showInSales: typeof input.showInSales === 'boolean' ? input.showInSales : true,
  });
  if (!check.valid) throw new Error(check.errors[0]);

  const ref = doc(collection(db, 'workspaces', ctx.workspaceId, 'products'));
  try {
    await setDoc(ref, {
      ownerId: ctx.uid,
      ...check.sanitized,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const now = Date.now();
    ctx.maps.products.set(ref.id, {
      id: ref.id,
      ownerId: ctx.uid,
      ...check.sanitized,
      showInSales: check.sanitized.showInSales ?? true,
      createdAtMs: now,
      updatedAtMs: now,
    });
    ctx.emitters.products();
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `workspaces/${ctx.workspaceId}/products/${ref.id}`);
  }
}
