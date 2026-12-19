import { doc, serverTimestamp, updateDoc, writeBatch } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '@/src/services/firebase';
import type { LedgerSessionCtx } from '@/src/services/ledger/ledgerTypes';
import { pruneCollectionItems } from '@/src/utils/collectionSync';

/** Marca uma venda como cancelada sem remover o registro histórico. */
export async function cancelSaleRecord(workspaceId: string, saleId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'workspaces', workspaceId, 'sales', saleId), {
      status: 'cancelled',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `workspaces/${workspaceId}/sales/${saleId}`);
  }
}

/** Exclui definitivamente uma venda e todos os seus itens vinculados. */
export async function deleteSaleWithItemsRecord(
  ctx: LedgerSessionCtx,
  saleId: string
): Promise<void> {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'workspaces', ctx.workspaceId, 'sales', saleId));
  const removedItemIds: string[] = [];
  for (const item of Array.from(ctx.maps.saleItems.values()).filter((i) => i.saleId === saleId)) {
    removedItemIds.push(item.id);
    batch.delete(doc(db, 'workspaces', ctx.workspaceId, 'saleItems', item.id));
  }
  try {
    await batch.commit();
    ctx.maps.sales.delete(saleId);
    pruneCollectionItems(ctx.maps.saleItems, removedItemIds);
    ctx.emitters.sales();
    ctx.emitters.saleItems();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `workspaces/${ctx.workspaceId}/sales/${saleId}`);
  }
}
