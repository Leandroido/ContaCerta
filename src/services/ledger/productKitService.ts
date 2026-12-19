/**
 * Serviço de persistência para kits de produtos e seus insumos extras no Firestore.
 */
import { collection, doc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '@/src/services/firebase';
import { commitChunkedOps, type LedgerBatchOp } from '@/src/services/firestoreMappers';
import { applyKitCascadeToMaps, collectAffectedKitUpdates, type KitCascadeResult } from '@/src/services/ledger/kitCostCascade';
import { buildKitItemCreateOps, buildKitProductWriteOp } from '@/src/services/ledger/kits/kitBatchOpsBuilders';
import { validateAndPrepareKitSave, type SaveProductWithKitOptions } from '@/src/services/ledger/kits/kitValidationHelpers';
import type { LedgerSessionCtx } from '@/src/services/ledger/ledgerTypes';
import { buildRecipeLineOps } from '@/src/services/ledger/productRecipeOps';
import type { Product } from '@/src/types/ledger';
import { pruneCollectionItems, upsertCollectionItems } from '@/src/utils/collectionSync';

/** Cria ou atualiza um kit de produtos (com insumos extras opcionais) em lote atômico. */
export async function saveProductWithKitRecord(
  ctx: LedgerSessionCtx,
  opts: SaveProductWithKitOptions
): Promise<string> {
  const prepared = validateAndPrepareKitSave(ctx, opts);
  const basePath = `workspaces/${ctx.workspaceId}`;
  const isEditing = Boolean(opts.productId);
  const productRef = isEditing ? doc(db, basePath, 'products', opts.productId!) : doc(collection(db, basePath, 'products'));
  const targetProductId = productRef.id;
  const existingKitItems = prepared.allCurrentKitItems.filter((k) => k.kitProductId === targetProductId);
  const allCurrentRecipeItems = Array.from(ctx.maps.recipeItems.values());
  const existingRecipeItems = allCurrentRecipeItems.filter((r) => r.productId === targetProductId);

  const ops: LedgerBatchOp[] = [
    buildKitProductWriteOp({
      isEditing, productRef, uid: ctx.uid, baseFields: prepared.sanitizedBaseFields,
      sanitizedCostPriceCents: prepared.sanitizedCostPriceCents, pricingMode: opts.pricingMode,
    }),
  ];
  const removedRecipeIds = existingRecipeItems.map((item) => {
    ops.push({ kind: 'delete', ref: doc(db, basePath, 'recipeItems', item.id) });
    return item.id;
  });
  const removedKitItemIds = existingKitItems.map((item) => {
    ops.push({ kind: 'delete', ref: doc(db, basePath, 'kitItems', item.id) });
    return item.id;
  });

  const now = Date.now();
  const recipeBuild = buildRecipeLineOps({
    basePath, uid: ctx.uid, productId: targetProductId,
    lines: prepared.extraIngredientLines, ingredientsById: ctx.maps.ingredients, now,
  });
  const kitBuild = buildKitItemCreateOps({
    basePath, uid: ctx.uid, kitProductId: targetProductId,
    items: opts.items, productsById: ctx.maps.products, now,
  });
  ops.push(...recipeBuild.ops, ...kitBuild.ops);

  const nextLocalProduct: Product = {
    id: targetProductId,
    ownerId: prepared.existingLocalProduct?.ownerId ?? ctx.uid,
    ...prepared.sanitizedBaseFields,
    showInSales: prepared.resolvedShowInSales,
    isKit: true,
    kitPricingMode: opts.pricingMode,
    createdAtMs: prepared.existingLocalProduct?.createdAtMs ?? now,
    updatedAtMs: now,
    ...(prepared.sanitizedCostPriceCents !== undefined ? { costPriceCents: prepared.sanitizedCostPriceCents } : {}),
  };

  let kitCascade: KitCascadeResult = { ops: [], updatedKitProducts: [], updatedKitItems: [] };
  if (isEditing) {
    const nextProductsMap = new Map(ctx.maps.products);
    nextProductsMap.set(targetProductId, nextLocalProduct);
    const removedKitSet = new Set(removedKitItemIds);
    const removedRecipeSet = new Set(removedRecipeIds);
    kitCascade = collectAffectedKitUpdates(
      ctx.maps, nextProductsMap, new Set([targetProductId]), basePath, now,
      [...prepared.allCurrentKitItems.filter((k) => !removedKitSet.has(k.id)), ...kitBuild.createdLocalKitItems],
      [...allCurrentRecipeItems.filter((r) => !removedRecipeSet.has(r.id)), ...recipeBuild.createdLocalRecipeItems]
    );
    ops.push(...kitCascade.ops);
  }

  try {
    await commitChunkedOps(ops);
    ctx.maps.products.set(targetProductId, nextLocalProduct);
    applyKitCascadeToMaps(ctx.maps, kitCascade);
    if (removedRecipeIds.length > 0 || recipeBuild.createdLocalRecipeItems.length > 0) {
      pruneCollectionItems(ctx.maps.recipeItems, removedRecipeIds);
      upsertCollectionItems(ctx.maps.recipeItems, recipeBuild.createdLocalRecipeItems);
      ctx.emitters.recipeItems();
    }
    pruneCollectionItems(ctx.maps.kitItems, removedKitItemIds);
    upsertCollectionItems(ctx.maps.kitItems, kitBuild.createdLocalKitItems);
    ctx.emitters.products();
    ctx.emitters.kitItems();
    return targetProductId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${basePath}/products/${targetProductId}`);
  }
}
