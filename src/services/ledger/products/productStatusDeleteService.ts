/**
 * Alternância de status, visibilidade em vendas e exclusão segura de produtos.
 */
import { doc, serverTimestamp, updateDoc, writeBatch } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '@/src/services/firebase';
import type { LedgerSessionCtx } from '@/src/services/ledger/ledgerTypes';
import type { Product } from '@/src/types/ledger';
import { pruneCollectionItems } from '@/src/utils/collectionSync';

/** Alterna o status ativo/inativo de um produto. */
export async function toggleProductActiveRecord(workspaceId: string, product: Product): Promise<void> {
  try {
    await updateDoc(doc(db, 'workspaces', workspaceId, 'products', product.id), {
      active: !product.active,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `workspaces/${workspaceId}/products/${product.id}`);
  }
}

/** Alterna a visibilidade do produto na tela de lançamento de vendas. */
export async function toggleProductShowInSalesRecord(ctx: LedgerSessionCtx, product: Product): Promise<void> {
  const nextShowInSales = product.showInSales === false;
  try {
    await updateDoc(doc(db, 'workspaces', ctx.workspaceId, 'products', product.id), {
      showInSales: nextShowInSales,
      updatedAt: serverTimestamp(),
    });
    const existingProd = ctx.maps.products.get(product.id);
    if (existingProd) {
      ctx.maps.products.set(product.id, { ...existingProd, showInSales: nextShowInSales, updatedAtMs: Date.now() });
      ctx.emitters.products();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `workspaces/${ctx.workspaceId}/products/${product.id}`);
  }
}

/** Exclui um produto e seus vínculos de receita/kit, bloqueando caso integre outro kit. */
export async function deleteProductRecord(ctx: LedgerSessionCtx, productId: string): Promise<void> {
  const usedInKits = Array.from(ctx.maps.kitItems.values()).some(
    (k) => k.componentProductId === productId && k.kitProductId !== productId
  );
  if (usedInKits) {
    throw new Error('Este produto faz parte de um ou mais kits. Remova-o dos kits antes de excluir.');
  }

  const basePath = `workspaces/${ctx.workspaceId}`;
  const batch = writeBatch(db);
  batch.delete(doc(db, basePath, 'products', productId));
  const removedRecipeIds = Array.from(ctx.maps.recipeItems.values())
    .filter((r) => r.productId === productId)
    .map((item) => {
      batch.delete(doc(db, basePath, 'recipeItems', item.id));
      return item.id;
    });
  const removedKitItemIds = Array.from(ctx.maps.kitItems.values())
    .filter((k) => k.kitProductId === productId)
    .map((kItem) => {
      batch.delete(doc(db, basePath, 'kitItems', kItem.id));
      return kItem.id;
    });

  try {
    await batch.commit();
    ctx.maps.products.delete(productId);
    pruneCollectionItems(ctx.maps.recipeItems, removedRecipeIds);
    pruneCollectionItems(ctx.maps.kitItems, removedKitItemIds);
    ctx.emitters.products();
    ctx.emitters.recipeItems();
    if (removedKitItemIds.length > 0) ctx.emitters.kitItems();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${basePath}/products/${productId}`);
  }
}
