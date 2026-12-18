/**
 * Serviço de persistência para kits de produtos e seus insumos extras no Firestore.
 */
import { collection, deleteField, doc, serverTimestamp } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '@/src/services/firebase';
import { commitChunkedOps, type LedgerBatchOp } from '@/src/services/firestoreMappers';
import {
  applyKitCascadeToMaps,
  collectAffectedKitUpdates,
  type KitCascadeResult,
} from '@/src/services/ledger/kitCostCascade';
import type { LedgerSessionCtx } from '@/src/services/ledger/ledgerTypes';
import { buildRecipeLineOps } from '@/src/services/ledger/productRecipeOps';
import type { KitItem, KitItemInput, KitPricingMode, Product, RecipeItemInput } from '@/src/types/ledger';
import { pruneCollectionItems, upsertCollectionItems } from '@/src/utils/collectionSync';
import {
  BLUEPRINT_LIMITS,
  computeKitPricingSummary,
  validateKitLines,
  validateProductInput,
  validateRecipeLines,
} from '@/src/utils/ledger';

/** Cria ou atualiza um kit de produtos (com insumos extras opcionais) em lote atômico. */
export async function saveProductWithKitRecord(
  ctx: LedgerSessionCtx,
  opts: {
    productId?: string;
    name: string;
    sku: string;
    category: string;
    unit: string;
    unitPriceCents: number;
    active: boolean;
    showInSales?: boolean;
    pricingMode: KitPricingMode;
    items: KitItemInput[];
    ingredientItems?: RecipeItemInput[];
  }
): Promise<string> {
  const allCurrentKitItems = Array.from(ctx.maps.kitItems.values());
  const linesCheck = validateKitLines(opts.items, ctx.maps.products, opts.productId, allCurrentKitItems);
  if (!linesCheck.valid) throw new Error(linesCheck.errors[0]);

  const extraIngredientLines = opts.ingredientItems ?? [];
  const currentCustomUnits = Array.from(ctx.maps.customUnits.values());
  if (extraIngredientLines.length > 0) {
    const ingCheck = validateRecipeLines(extraIngredientLines, ctx.maps.ingredients, 1, currentCustomUnits);
    if (!ingCheck.valid) throw new Error(ingCheck.errors[0]);
  }

  const summary = computeKitPricingSummary(
    opts.items,
    ctx.maps.products,
    opts.pricingMode,
    extraIngredientLines,
    ctx.maps.ingredients,
    currentCustomUnits
  );
  if (summary.hasIncompatibleIngredientUnits) {
    throw new Error('Há ingredientes extras com unidade incompatível no kit.');
  }
  if (summary.missingIngredientsCount > 0) {
    throw new Error('Um ou mais ingredientes selecionados no kit não foram encontrados.');
  }

  const existingLocalProduct = opts.productId ? ctx.maps.products.get(opts.productId) : undefined;
  const resolvedShowInSales =
    typeof opts.showInSales === 'boolean' ? opts.showInSales : (existingLocalProduct?.showInSales ?? true);

  const productCheck = validateProductInput({
    name: opts.name,
    sku: opts.sku,
    category: opts.category,
    unit: opts.unit,
    unitPriceCents: opts.unitPriceCents,
    costPriceCents: summary.costPriceCents,
    active: opts.active,
    showInSales: resolvedShowInSales,
    isKit: true,
    kitPricingMode: opts.pricingMode,
  });
  if (!productCheck.valid) throw new Error(productCheck.errors[0]);

  const basePath = `workspaces/${ctx.workspaceId}`;
  const isEditing = Boolean(opts.productId);
  const productRef = isEditing
    ? doc(db, basePath, 'products', opts.productId!)
    : doc(collection(db, basePath, 'products'));
  const targetProductId = productRef.id;

  const existingKitItems = allCurrentKitItems.filter((k) => k.kitProductId === targetProductId);
  const allCurrentRecipeItems = Array.from(ctx.maps.recipeItems.values());
  const existingRecipeItems = allCurrentRecipeItems.filter((r) => r.productId === targetProductId);

  const ops: LedgerBatchOp[] = [];
  const {
    costPriceCents: sanitizedCostPriceCents,
    isKit: _ignoredIsKit,
    kitPricingMode: _ignoredKitMode,
    ...baseFields
  } = productCheck.sanitized;

  if (isEditing) {
    ops.push({
      kind: 'update',
      ref: productRef,
      data: {
        ...baseFields,
        costPriceCents: sanitizedCostPriceCents !== undefined ? sanitizedCostPriceCents : deleteField(),
        recipeYield: deleteField(),
        recipeNotes: deleteField(),
        recipeCompleted: deleteField(),
        isKit: true,
        kitPricingMode: opts.pricingMode,
        updatedAt: serverTimestamp(),
      },
    });
  } else {
    const createData: Record<string, unknown> = {
      ownerId: ctx.uid,
      ...baseFields,
      isKit: true,
      kitPricingMode: opts.pricingMode,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (sanitizedCostPriceCents !== undefined) createData.costPriceCents = sanitizedCostPriceCents;
    ops.push({ kind: 'set', ref: productRef, data: createData });
  }

  const removedRecipeIds = existingRecipeItems.map((oldRecipeItem) => {
    ops.push({ kind: 'delete', ref: doc(db, basePath, 'recipeItems', oldRecipeItem.id) });
    return oldRecipeItem.id;
  });
  const removedKitItemIds = existingKitItems.map((oldItem) => {
    ops.push({ kind: 'delete', ref: doc(db, basePath, 'kitItems', oldItem.id) });
    return oldItem.id;
  });

  const now = Date.now();
  const { ops: recipeOps, createdLocalRecipeItems } = buildRecipeLineOps({
    basePath,
    uid: ctx.uid,
    productId: targetProductId,
    lines: extraIngredientLines,
    ingredientsById: ctx.maps.ingredients,
    now,
  });
  ops.push(...recipeOps);

  const createdLocalKitItems: KitItem[] = [];
  for (const line of opts.items) {
    const comp = ctx.maps.products.get(line.componentProductId)!;
    const lineRef = doc(collection(db, basePath, 'kitItems'));
    const cleanQty = Math.round(line.quantity * 10000) / 10000;
    const compNameSnap = comp.name.slice(0, BLUEPRINT_LIMITS.PRODUCT_NAME_MAX);
    const compUnitSnap = comp.unit.slice(0, BLUEPRINT_LIMITS.PRODUCT_UNIT_MAX);

    ops.push({
      kind: 'set',
      ref: lineRef,
      data: {
        ownerId: ctx.uid,
        kitProductId: targetProductId,
        componentProductId: comp.id,
        componentProductNameSnapshot: compNameSnap,
        componentUnitSnapshot: compUnitSnap,
        quantity: cleanQty,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
    });

    createdLocalKitItems.push({
      id: lineRef.id,
      ownerId: ctx.uid,
      kitProductId: targetProductId,
      componentProductId: comp.id,
      componentProductNameSnapshot: compNameSnap,
      componentUnitSnapshot: compUnitSnap,
      quantity: cleanQty,
      createdAtMs: now,
      updatedAtMs: now,
    });
  }

  const nextLocalProduct: Product = {
    id: targetProductId,
    ownerId: existingLocalProduct?.ownerId ?? ctx.uid,
    ...baseFields,
    showInSales: resolvedShowInSales,
    isKit: true,
    kitPricingMode: opts.pricingMode,
    createdAtMs: existingLocalProduct?.createdAtMs ?? now,
    updatedAtMs: now,
  };
  if (sanitizedCostPriceCents !== undefined) nextLocalProduct.costPriceCents = sanitizedCostPriceCents;

  const removedKitItemIdSet = new Set(removedKitItemIds);
  const nextKitItemsSnapshot = [
    ...allCurrentKitItems.filter((k) => !removedKitItemIdSet.has(k.id)),
    ...createdLocalKitItems,
  ];
  const removedRecipeIdSet = new Set(removedRecipeIds);
  const nextRecipeItemsSnapshot = [
    ...allCurrentRecipeItems.filter((r) => !removedRecipeIdSet.has(r.id)),
    ...createdLocalRecipeItems,
  ];

  let kitCascade: KitCascadeResult = { ops: [], updatedKitProducts: [], updatedKitItems: [] };
  if (isEditing) {
    const nextProductsMap = new Map(ctx.maps.products);
    nextProductsMap.set(targetProductId, nextLocalProduct);
    kitCascade = collectAffectedKitUpdates(
      ctx.maps,
      nextProductsMap,
      new Set([targetProductId]),
      basePath,
      now,
      nextKitItemsSnapshot,
      nextRecipeItemsSnapshot
    );
    ops.push(...kitCascade.ops);
  }

  try {
    await commitChunkedOps(ops);
    ctx.maps.products.set(targetProductId, nextLocalProduct);
    applyKitCascadeToMaps(ctx.maps, kitCascade);
    if (removedRecipeIds.length > 0 || createdLocalRecipeItems.length > 0) {
      pruneCollectionItems(ctx.maps.recipeItems, removedRecipeIds);
      upsertCollectionItems(ctx.maps.recipeItems, createdLocalRecipeItems);
      ctx.emitters.recipeItems();
    }
    pruneCollectionItems(ctx.maps.kitItems, removedKitItemIds);
    upsertCollectionItems(ctx.maps.kitItems, createdLocalKitItems);
    ctx.emitters.products();
    ctx.emitters.kitItems();
    return targetProductId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${basePath}/products/${targetProductId}`);
  }
}
