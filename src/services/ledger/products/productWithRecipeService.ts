/**
 * Persistência atômica de produto com ficha técnica (receita) e recálculo de kits dependentes.
 */
import { doc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '@/src/services/firebase';
import { commitChunkedOps, type LedgerBatchOp } from '@/src/services/firestoreMappers';
import {
  applyKitCascadeToMaps,
  collectAffectedKitUpdates,
  type KitCascadeResult,
} from '@/src/services/ledger/kitCostCascade';
import type { LedgerSessionCtx } from '@/src/services/ledger/ledgerTypes';
import { buildRecipeLineOps } from '@/src/services/ledger/productRecipeOps';
import {
  prepareProductWithRecipeDraft,
  type SaveProductWithRecipeInput,
} from '@/src/services/ledger/products/productRecipePayload';
import { pruneCollectionItems, upsertCollectionItems } from '@/src/utils/collectionSync';

/** Cria ou atualiza um produto com sua receita em lote atômico. */
export async function saveProductWithRecipeRecord(
  ctx: LedgerSessionCtx,
  opts: SaveProductWithRecipeInput
): Promise<string> {
  const now = Date.now();
  const basePath = `workspaces/${ctx.workspaceId}`;
  const { targetProductId, isEditing, productOp, nextLocalProduct } = prepareProductWithRecipeDraft(ctx, opts, now);

  const ops: LedgerBatchOp[] = [productOp];
  const removedRecipeIds = Array.from(ctx.maps.recipeItems.values())
    .filter((item) => item.productId === targetProductId)
    .map((item) => {
      ops.push({ kind: 'delete', ref: doc(db, basePath, 'recipeItems', item.id) });
      return item.id;
    });
  const removedKitItemIds = Array.from(ctx.maps.kitItems.values())
    .filter((item) => item.kitProductId === targetProductId)
    .map((item) => {
      ops.push({ kind: 'delete', ref: doc(db, basePath, 'kitItems', item.id) });
      return item.id;
    });

  const { ops: recipeOps, createdLocalRecipeItems } = buildRecipeLineOps({
    basePath, uid: ctx.uid, productId: targetProductId,
    lines: opts.recipeItems, ingredientsById: ctx.maps.ingredients, now,
  });
  ops.push(...recipeOps);

  const removedKitItemIdSet = new Set(removedKitItemIds);
  const nextKitItemsSnapshot = Array.from(ctx.maps.kitItems.values()).filter((k) => !removedKitItemIdSet.has(k.id));

  let kitCascade: KitCascadeResult = { ops: [], updatedKitProducts: [], updatedKitItems: [] };
  if (isEditing) {
    const nextProductsMap = new Map(ctx.maps.products);
    nextProductsMap.set(targetProductId, nextLocalProduct);
    kitCascade = collectAffectedKitUpdates(
      ctx.maps, nextProductsMap, new Set([targetProductId]), basePath, now, nextKitItemsSnapshot
    );
    ops.push(...kitCascade.ops);
  }

  try {
    await commitChunkedOps(ops);
    ctx.maps.products.set(targetProductId, nextLocalProduct);
    applyKitCascadeToMaps(ctx.maps, kitCascade);
    pruneCollectionItems(ctx.maps.recipeItems, removedRecipeIds);
    upsertCollectionItems(ctx.maps.recipeItems, createdLocalRecipeItems);
    if (removedKitItemIds.length > 0) pruneCollectionItems(ctx.maps.kitItems, removedKitItemIds);
    ctx.emitters.products();
    ctx.emitters.recipeItems();
    if (removedKitItemIds.length > 0 || kitCascade.updatedKitItems.length > 0) ctx.emitters.kitItems();
    return targetProductId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${basePath}/products/${targetProductId}`);
  }
}
