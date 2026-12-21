/**
 * Serviço de exclusão segura de ingredientes e remoção do histórico de preços associado.
 */
import { collection, doc, getDocs, limit, query, where } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '@/src/services/firebase';
import {
  commitChunkedOps,
  mapIngredientPriceHistoryDoc,
  type LedgerBatchOp,
} from '@/src/services/firestoreMappers';
import type { LedgerSessionCtx } from '@/src/services/ledger/ledgerTypes';
import { FIRESTORE_PAGE_SIZE, pruneCollectionItems } from '@/src/utils/collectionSync';

/** Remove um ingrediente e seu histórico de preços caso não esteja vinculado a receitas. */
export async function deleteIngredientRecord(
  ctx: LedgerSessionCtx,
  ingredientId: string,
  isHistoryLoadedForIngredient: boolean
): Promise<void> {
  const usedInRecipes = Array.from(ctx.maps.recipeItems.values()).some(
    (r) => r.ingredientId === ingredientId
  );
  if (usedInRecipes) {
    throw new Error(
      'Este ingrediente faz parte da receita de um ou mais produtos ou kits. Remova-o antes de excluir.'
    );
  }

  const basePath = `workspaces/${ctx.workspaceId}`;
  let historyEntries = Array.from(ctx.maps.ingredientPriceHistory.values()).filter(
    (h) => h.ingredientId === ingredientId
  );
  if (!isHistoryLoadedForIngredient && ctx.workspaceId) {
    try {
      const histSnap = await getDocs(
        query(
          collection(db, basePath, 'ingredientPriceHistory'),
          where('ingredientId', '==', ingredientId),
          limit(FIRESTORE_PAGE_SIZE)
        )
      );
      historyEntries = histSnap.docs.map(mapIngredientPriceHistoryDoc);
    } catch {
      // Prossegue com as entradas locais caso a busca falhe
    }
  }
  const ops: LedgerBatchOp[] = [
    { kind: 'delete', ref: doc(db, basePath, 'ingredients', ingredientId) },
    ...historyEntries.map((h) => ({
      kind: 'delete' as const,
      ref: doc(db, basePath, 'ingredientPriceHistory', h.id),
    })),
  ];

  try {
    await commitChunkedOps(ops);
    ctx.maps.ingredients.delete(ingredientId);
    pruneCollectionItems(
      ctx.maps.ingredientPriceHistory,
      historyEntries.map((h) => h.id)
    );
    ctx.emitters.ingredients();
    ctx.emitters.ingredientPriceHistory();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${basePath}/ingredients/${ingredientId}`);
  }
}
