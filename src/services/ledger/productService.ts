/**
 * Serviço de persistência para produtos simples e produtos com ficha técnica (receita) no Firestore.
 */
import {
  collection,
  deleteField,
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '@/src/services/firebase';
import { commitChunkedOps, type LedgerBatchOp } from '@/src/services/firestoreMappers';
import {
  applyKitCascadeToMaps,
  collectAffectedKitUpdates,
  type KitCascadeResult,
} from '@/src/services/ledger/kitCostCascade';
import type { LedgerSessionCtx } from '@/src/services/ledger/ledgerTypes';
import { buildRecipeLineOps } from '@/src/services/ledger/productRecipeOps';
import type { Product, ProductInput, RecipeItemInput } from '@/src/types/ledger';
import { pruneCollectionItems, upsertCollectionItems } from '@/src/utils/collectionSync';
import {
  computeRecipeCostSummary,
  validateProductInput,
  validateRecipeLines,
} from '@/src/utils/ledger';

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

/** Atualiza um produto e propaga alterações para kits dependentes. */
export async function updateProductRecord(
  ctx: LedgerSessionCtx,
  productId: string,
  input: ProductInput
): Promise<void> {
  const existingProd = ctx.maps.products.get(productId);
  const resolvedShowInSales =
    typeof input.showInSales === 'boolean' ? input.showInSales : (existingProd?.showInSales ?? true);
  const check = validateProductInput({
    ...input,
    showInSales: resolvedShowInSales,
  });
  if (!check.valid) throw new Error(check.errors[0]);

  const basePath = `workspaces/${ctx.workspaceId}`;
  const { costPriceCents, recipeYield, recipeNotes, recipeCompleted, isKit, kitPricingMode, ...baseFields } =
    check.sanitized;
  const updatePayload: Record<string, unknown> = {
    ...baseFields,
    costPriceCents: costPriceCents !== undefined ? costPriceCents : deleteField(),
    recipeYield: recipeYield !== undefined ? recipeYield : deleteField(),
    recipeNotes: recipeNotes !== undefined ? recipeNotes : deleteField(),
    recipeCompleted: recipeCompleted !== undefined ? recipeCompleted : deleteField(),
    isKit: isKit !== undefined ? isKit : deleteField(),
    kitPricingMode: kitPricingMode !== undefined ? kitPricingMode : deleteField(),
    updatedAt: serverTimestamp(),
  };

  const now = Date.now();
  const ops: LedgerBatchOp[] = [
    { kind: 'update', ref: doc(db, basePath, 'products', productId), data: updatePayload },
  ];

  const nextProductsMap = new Map(ctx.maps.products);
  const updatedLocalProduct: Product = {
    id: productId,
    ownerId: existingProd?.ownerId ?? ctx.uid,
    ...baseFields,
    showInSales: resolvedShowInSales,
    createdAtMs: existingProd?.createdAtMs ?? now,
    updatedAtMs: now,
  };
  if (costPriceCents !== undefined) updatedLocalProduct.costPriceCents = costPriceCents;
  if (recipeYield !== undefined) updatedLocalProduct.recipeYield = recipeYield;
  if (recipeNotes !== undefined) updatedLocalProduct.recipeNotes = recipeNotes;
  if (recipeCompleted !== undefined) updatedLocalProduct.recipeCompleted = recipeCompleted;
  if (isKit !== undefined) updatedLocalProduct.isKit = isKit;
  if (kitPricingMode !== undefined) updatedLocalProduct.kitPricingMode = kitPricingMode;
  nextProductsMap.set(productId, updatedLocalProduct);

  const kitCascade = collectAffectedKitUpdates(
    ctx.maps,
    nextProductsMap,
    new Set([productId]),
    basePath,
    now
  );
  ops.push(...kitCascade.ops);

  try {
    await commitChunkedOps(ops);
    ctx.maps.products.set(productId, updatedLocalProduct);
    applyKitCascadeToMaps(ctx.maps, kitCascade);
    ctx.emitters.products();
    if (kitCascade.updatedKitItems.length > 0) ctx.emitters.kitItems();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `workspaces/${ctx.workspaceId}/products/${productId}`);
  }
}

/** Cria ou atualiza um produto com sua receita em lote atômico. */
export async function saveProductWithRecipeRecord(
  ctx: LedgerSessionCtx,
  opts: {
    productId?: string;
    product: ProductInput;
    recipeItems: RecipeItemInput[];
    recipeYield: number;
    recipeNotes?: string;
    recipeCompleted?: boolean;
  }
): Promise<string> {
  const existingLocalProduct = opts.productId ? ctx.maps.products.get(opts.productId) : undefined;
  const resolvedShowInSales =
    typeof opts.product.showInSales === 'boolean'
      ? opts.product.showInSales
      : (existingLocalProduct?.showInSales ?? true);
  const productCheck = validateProductInput({
    ...opts.product,
    showInSales: resolvedShowInSales,
    recipeNotes: opts.recipeNotes ?? opts.product.recipeNotes,
    recipeCompleted: opts.recipeCompleted ?? opts.product.recipeCompleted,
  });
  if (!productCheck.valid) throw new Error(productCheck.errors[0]);

  const ingredientsById = ctx.maps.ingredients;
  const currentCustomUnits = Array.from(ctx.maps.customUnits.values());
  const hasRecipe = opts.recipeItems.length > 0;
  const effectiveYield = hasRecipe ? opts.recipeYield : 1;

  if (hasRecipe) {
    const recipeCheck = validateRecipeLines(
      opts.recipeItems,
      ingredientsById,
      effectiveYield,
      currentCustomUnits
    );
    if (!recipeCheck.valid) throw new Error(recipeCheck.errors[0]);
  }

  const computedSummary = hasRecipe
    ? computeRecipeCostSummary(opts.recipeItems, ingredientsById, effectiveYield, currentCustomUnits)
    : null;

  if (computedSummary && (computedSummary.hasIncompatibleUnits || computedSummary.missingIngredientsCount > 0)) {
    throw new Error('Corrija as unidades incompatíveis ou ingredientes ausentes na receita antes de salvar.');
  }

  const basePath = `workspaces/${ctx.workspaceId}`;
  const isEditing = Boolean(opts.productId);
  const productRef = isEditing
    ? doc(db, basePath, 'products', opts.productId!)
    : doc(collection(db, basePath, 'products'));
  const targetProductId = productRef.id;

  const existingRecipeItems = Array.from(ctx.maps.recipeItems.values()).filter(
    (item) => item.productId === targetProductId
  );
  const existingKitItems = Array.from(ctx.maps.kitItems.values()).filter(
    (item) => item.kitProductId === targetProductId
  );

  const resolvedCostPriceCents = hasRecipe
    ? computedSummary!.unitCostCents
    : productCheck.sanitized.costPriceCents;
  const resolvedRecipeYield = hasRecipe ? computedSummary!.recipeYield : undefined;
  const resolvedRecipeNotes = productCheck.sanitized.recipeNotes;
  const resolvedRecipeCompleted = hasRecipe ? Boolean(productCheck.sanitized.recipeCompleted) : undefined;

  const ops: LedgerBatchOp[] = [];
  const {
    costPriceCents: _ignoredCost,
    recipeYield: _ignoredYield,
    recipeNotes: _ignoredNotes,
    recipeCompleted: _ignoredCompleted,
    isKit: _ignoredIsKit,
    kitPricingMode: _ignoredKitMode,
    ...baseProductFields
  } = productCheck.sanitized;

  if (isEditing) {
    ops.push({
      kind: 'update',
      ref: productRef,
      data: {
        ...baseProductFields,
        costPriceCents: resolvedCostPriceCents !== undefined ? resolvedCostPriceCents : deleteField(),
        recipeYield: resolvedRecipeYield !== undefined ? resolvedRecipeYield : deleteField(),
        recipeNotes: resolvedRecipeNotes !== undefined ? resolvedRecipeNotes : deleteField(),
        recipeCompleted: resolvedRecipeCompleted !== undefined ? resolvedRecipeCompleted : deleteField(),
        isKit: deleteField(),
        kitPricingMode: deleteField(),
        updatedAt: serverTimestamp(),
      },
    });
  } else {
    const createData: Record<string, unknown> = {
      ownerId: ctx.uid,
      ...baseProductFields,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (resolvedCostPriceCents !== undefined) createData.costPriceCents = resolvedCostPriceCents;
    if (resolvedRecipeYield !== undefined) createData.recipeYield = resolvedRecipeYield;
    if (resolvedRecipeNotes !== undefined) createData.recipeNotes = resolvedRecipeNotes;
    if (resolvedRecipeCompleted !== undefined) createData.recipeCompleted = resolvedRecipeCompleted;
    ops.push({ kind: 'set', ref: productRef, data: createData });
  }

  const removedRecipeIds = existingRecipeItems.map((item) => {
    ops.push({ kind: 'delete', ref: doc(db, basePath, 'recipeItems', item.id) });
    return item.id;
  });
  const removedKitItemIds = existingKitItems.map((item) => {
    ops.push({ kind: 'delete', ref: doc(db, basePath, 'kitItems', item.id) });
    return item.id;
  });

  const now = Date.now();
  const { ops: recipeOps, createdLocalRecipeItems } = buildRecipeLineOps({
    basePath,
    uid: ctx.uid,
    productId: targetProductId,
    lines: opts.recipeItems,
    ingredientsById,
    now,
  });
  ops.push(...recipeOps);

  const nextLocalProduct: Product = {
    id: targetProductId,
    ownerId: existingLocalProduct?.ownerId ?? ctx.uid,
    ...baseProductFields,
    showInSales: resolvedShowInSales,
    costPriceCents: resolvedCostPriceCents,
    recipeYield: resolvedRecipeYield,
    createdAtMs: existingLocalProduct?.createdAtMs ?? now,
    updatedAtMs: now,
  };
  if (resolvedRecipeNotes !== undefined) nextLocalProduct.recipeNotes = resolvedRecipeNotes;
  if (resolvedRecipeCompleted !== undefined) nextLocalProduct.recipeCompleted = resolvedRecipeCompleted;

  const removedKitItemIdSet = new Set(removedKitItemIds);
  const nextKitItemsSnapshot = Array.from(ctx.maps.kitItems.values()).filter(
    (k) => !removedKitItemIdSet.has(k.id)
  );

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
      nextKitItemsSnapshot
    );
    ops.push(...kitCascade.ops);
  }

  try {
    await commitChunkedOps(ops);
    ctx.maps.products.set(targetProductId, nextLocalProduct);
    applyKitCascadeToMaps(ctx.maps, kitCascade);
    pruneCollectionItems(ctx.maps.recipeItems, removedRecipeIds);
    upsertCollectionItems(ctx.maps.recipeItems, createdLocalRecipeItems);
    if (removedKitItemIds.length > 0) {
      pruneCollectionItems(ctx.maps.kitItems, removedKitItemIds);
    }
    ctx.emitters.products();
    ctx.emitters.recipeItems();
    if (removedKitItemIds.length > 0 || kitCascade.updatedKitItems.length > 0) ctx.emitters.kitItems();
    return targetProductId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${basePath}/products/${targetProductId}`);
  }
}

/** Alterna o status ativo/inativo de um produto. */
export async function toggleProductActiveRecord(
  workspaceId: string,
  product: Product
): Promise<void> {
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
export async function toggleProductShowInSalesRecord(
  ctx: LedgerSessionCtx,
  product: Product
): Promise<void> {
  const nextShowInSales = product.showInSales === false;
  try {
    await updateDoc(doc(db, 'workspaces', ctx.workspaceId, 'products', product.id), {
      showInSales: nextShowInSales,
      updatedAt: serverTimestamp(),
    });
    const existingProd = ctx.maps.products.get(product.id);
    if (existingProd) {
      ctx.maps.products.set(product.id, {
        ...existingProd,
        showInSales: nextShowInSales,
        updatedAtMs: Date.now(),
      });
      ctx.emitters.products();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `workspaces/${ctx.workspaceId}/products/${product.id}`);
  }
}

/** Exclui um produto e seus vínculos de receita/kit, bloqueando caso integre outro kit. */
export async function deleteProductRecord(
  ctx: LedgerSessionCtx,
  productId: string
): Promise<void> {
  const usedInKits = Array.from(ctx.maps.kitItems.values()).some(
    (k) => k.componentProductId === productId && k.kitProductId !== productId
  );
  if (usedInKits) {
    throw new Error('Este produto faz parte de um ou mais kits. Remova-o dos kits antes de excluir.');
  }

  const basePath = `workspaces/${ctx.workspaceId}`;
  const productRecipeItems = Array.from(ctx.maps.recipeItems.values()).filter((r) => r.productId === productId);
  const productKitItems = Array.from(ctx.maps.kitItems.values()).filter((k) => k.kitProductId === productId);

  const batch = writeBatch(db);
  batch.delete(doc(db, basePath, 'products', productId));
  const removedRecipeIds = productRecipeItems.map((item) => {
    batch.delete(doc(db, basePath, 'recipeItems', item.id));
    return item.id;
  });
  const removedKitItemIds = productKitItems.map((kItem) => {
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
