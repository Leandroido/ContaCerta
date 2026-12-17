/**
 * Serviço de persistência para produtos, ingredientes, receitas, kits e recálculo em cascata de custos.
 */
import {
  collection,
  deleteField,
  doc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '@/src/services/firebase';
import {
  commitChunkedOps,
  mapIngredientPriceHistoryDoc,
  type LedgerBatchOp,
} from '@/src/services/firestoreMappers';
import type { LedgerMaps, LedgerSessionCtx } from '@/src/services/ledger/ledgerSyncService';
import type {
  CustomUnit,
  Ingredient,
  IngredientInput,
  IngredientPriceHistoryEntry,
  KitItem,
  KitItemInput,
  KitPricingMode,
  Product,
  ProductInput,
  RecipeItem,
  RecipeItemInput,
} from '@/src/types/ledger';
import { pruneCollectionItems, upsertCollectionItems } from '@/src/utils/collectionSync';
import {
  validateBulkIngredientPurchase,
  type IngredientPurchaseInput,
} from '@/src/utils/ingredientAnalytics';
import {
  BLUEPRINT_LIMITS,
  computeKitPricingSummary,
  computeRecipeCostSummary,
  validateIngredientInput,
  validateKitLines,
  validateProductInput,
  validateRecipeLines,
} from '@/src/utils/ledger';

/** Coleta atualizações em cascata de custos e snapshots quando componentes ou receitas mudam. */
export function collectAffectedKitUpdates(
  maps: LedgerMaps,
  nextProductsMap: Map<string, Product>,
  changedComponentIds: Set<string>,
  basePath: string,
  now: number,
  overrideKitItems?: KitItem[],
  overrideRecipeItems?: RecipeItem[],
  overrideIngredientsMap?: Map<string, Ingredient>,
  initialKitsToRecalc?: Set<string>,
  overrideCustomUnits?: CustomUnit[]
): {
  ops: LedgerBatchOp[];
  updatedKitProducts: Product[];
  updatedKitItems: KitItem[];
} {
  const ops: LedgerBatchOp[] = [];
  const updatedKitItemsById = new Map<string, KitItem>();
  const updatedKitOpsById = new Map<string, LedgerBatchOp>();
  const updatedKitProductsById = new Map<string, Product>();

  const initialKits = initialKitsToRecalc ?? new Set<string>();
  if (changedComponentIds.size === 0 && initialKits.size === 0) {
    return { ops, updatedKitProducts: [], updatedKitItems: [] };
  }

  const allKitItems = overrideKitItems ?? Array.from(maps.kitItems.values());
  const allRecipeItems = overrideRecipeItems ?? Array.from(maps.recipeItems.values());
  const activeIngredientsMap = overrideIngredientsMap ?? maps.ingredients;
  const activeCustomUnits = overrideCustomUnits ?? Array.from(maps.customUnits.values());

  const kitLinesByKitId = new Map<string, KitItem[]>();
  const kitItemsByComponentId = new Map<string, KitItem[]>();
  for (const item of allKitItems) {
    const byKit = kitLinesByKitId.get(item.kitProductId);
    if (byKit) byKit.push(item);
    else kitLinesByKitId.set(item.kitProductId, [item]);

    const byComp = kitItemsByComponentId.get(item.componentProductId);
    if (byComp) byComp.push(item);
    else kitItemsByComponentId.set(item.componentProductId, [item]);
  }

  const recipeLinesByProductId = new Map<string, RecipeItem[]>();
  for (const rec of allRecipeItems) {
    const list = recipeLinesByProductId.get(rec.productId);
    if (list) list.push(rec);
    else recipeLinesByProductId.set(rec.productId, [rec]);
  }

  const queue: string[] = Array.from(changedComponentIds);
  const recalcCountByKit = new Map<string, number>();

  function recalculateKit(kitId: string) {
    const count = recalcCountByKit.get(kitId) ?? 0;
    if (count >= 25) return;

    const kitProd = nextProductsMap.get(kitId);
    if (!kitProd || !kitProd.isKit) return;

    const kitLines = kitLinesByKitId.get(kitId);
    if (!kitLines || kitLines.length === 0) return;

    const kitRecipeLines = recipeLinesByProductId.get(kitId) ?? [];
    const summary = computeKitPricingSummary(
      kitLines,
      nextProductsMap,
      kitProd.kitPricingMode ?? 'sum',
      kitRecipeLines,
      activeIngredientsMap,
      activeCustomUnits
    );
    const costChanged = summary.costPriceCents !== kitProd.costPriceCents;
    if (!costChanged) return;

    recalcCountByKit.set(kitId, count + 1);

    updatedKitOpsById.set(kitId, {
      kind: 'update',
      ref: doc(db, basePath, 'products', kitId),
      data: {
        costPriceCents: summary.costPriceCents !== undefined ? summary.costPriceCents : deleteField(),
        updatedAt: serverTimestamp(),
      },
    });

    const nextKitProd: Product = {
      ...kitProd,
      updatedAtMs: now,
    };
    if (summary.costPriceCents !== undefined) {
      nextKitProd.costPriceCents = summary.costPriceCents;
    } else {
      delete nextKitProd.costPriceCents;
    }

    nextProductsMap.set(kitId, nextKitProd);
    updatedKitProductsById.set(kitId, nextKitProd);
    queue.push(kitId);
  }

  for (const kitId of initialKits) {
    recalculateKit(kitId);
  }

  let steps = 0;
  while (queue.length > 0 && steps < 500) {
    steps += 1;
    const changedId = queue.shift()!;
    const comp = nextProductsMap.get(changedId);
    const parentItems = kitItemsByComponentId.get(changedId);
    if (!parentItems || parentItems.length === 0) continue;
    const directParentKitIds = new Set<string>();

    for (const item of parentItems) {
      directParentKitIds.add(item.kitProductId);

      if (comp && !updatedKitItemsById.has(item.id)) {
        const nextNameSnap = comp.name.slice(0, BLUEPRINT_LIMITS.PRODUCT_NAME_MAX);
        const nextUnitSnap = comp.unit.slice(0, BLUEPRINT_LIMITS.PRODUCT_UNIT_MAX);
        if (nextNameSnap !== item.componentProductNameSnapshot || nextUnitSnap !== item.componentUnitSnapshot) {
          ops.push({
            kind: 'update',
            ref: doc(db, basePath, 'kitItems', item.id),
            data: {
              componentProductNameSnapshot: nextNameSnap,
              componentUnitSnapshot: nextUnitSnap,
              updatedAt: serverTimestamp(),
            },
          });
          updatedKitItemsById.set(item.id, {
            ...item,
            componentProductNameSnapshot: nextNameSnap,
            componentUnitSnapshot: nextUnitSnap,
            updatedAtMs: now,
          });
        }
      }
    }

    for (const kitId of directParentKitIds) {
      recalculateKit(kitId);
    }
  }

  ops.push(...updatedKitOpsById.values());

  return {
    ops,
    updatedKitProducts: Array.from(updatedKitProductsById.values()),
    updatedKitItems: Array.from(updatedKitItemsById.values()),
  };
}

/** Recalcula e sincroniza os custos dos kits ativos caso componentes ou ingredientes tenham divergência. */
export async function syncWorkspaceKitCosts(
  workspaceId: string,
  maps: LedgerMaps,
  emitProducts: () => void
): Promise<void> {
  const allKitItems = Array.from(maps.kitItems.values());
  if (allKitItems.length === 0) return;

  const kitProducts = Array.from(maps.products.values()).filter((p) => p.isKit);
  if (kitProducts.length === 0) return;

  const kitLinesByKitId = new Map<string, KitItem[]>();
  for (const item of allKitItems) {
    const list = kitLinesByKitId.get(item.kitProductId);
    if (list) list.push(item);
    else kitLinesByKitId.set(item.kitProductId, [item]);
  }

  const recipeLinesByProductId = new Map<string, RecipeItem[]>();
  for (const rec of maps.recipeItems.values()) {
    const list = recipeLinesByProductId.get(rec.productId);
    if (list) list.push(rec);
    else recipeLinesByProductId.set(rec.productId, [rec]);
  }

  const activeCustomUnits = Array.from(maps.customUnits.values());
  const updatesToApply: Array<{ kitId: string; newCostPriceCents?: number }> = [];

  for (const kitProd of kitProducts) {
    const kitLines = kitLinesByKitId.get(kitProd.id);
    if (!kitLines || kitLines.length === 0) continue;
    const kitRecipeLines = recipeLinesByProductId.get(kitProd.id) ?? [];
    const summary = computeKitPricingSummary(
      kitLines,
      maps.products,
      kitProd.kitPricingMode ?? 'sum',
      kitRecipeLines,
      maps.ingredients,
      activeCustomUnits
    );
    if (summary.costPriceCents !== kitProd.costPriceCents) {
      updatesToApply.push({ kitId: kitProd.id, newCostPriceCents: summary.costPriceCents });
    }
  }

  if (updatesToApply.length === 0) return;

  for (const update of updatesToApply) {
    const existing = maps.products.get(update.kitId);
    if (existing) {
      maps.products.set(update.kitId, {
        ...existing,
        costPriceCents: update.newCostPriceCents,
      });
    }
  }
  emitProducts();

  const basePath = `workspaces/${workspaceId}`;
  const ops: LedgerBatchOp[] = updatesToApply.map((u) => ({
    kind: 'update',
    ref: doc(db, basePath, 'products', u.kitId),
    data: {
      costPriceCents: u.newCostPriceCents !== undefined ? u.newCostPriceCents : deleteField(),
      updatedAt: serverTimestamp(),
    },
  }));

  await commitChunkedOps(ops);
}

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
    {
      kind: 'update',
      ref: doc(db, basePath, 'products', productId),
      data: updatePayload,
    },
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
    for (const kp of kitCascade.updatedKitProducts) {
      ctx.maps.products.set(kp.id, kp);
    }
    for (const ki of kitCascade.updatedKitItems) {
      ctx.maps.kitItems.set(ki.id, ki);
    }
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

  const removedRecipeIds: string[] = [];
  for (const oldItem of existingRecipeItems) {
    removedRecipeIds.push(oldItem.id);
    ops.push({ kind: 'delete', ref: doc(db, basePath, 'recipeItems', oldItem.id) });
  }

  const removedKitItemIds: string[] = [];
  for (const oldKitItem of existingKitItems) {
    removedKitItemIds.push(oldKitItem.id);
    ops.push({ kind: 'delete', ref: doc(db, basePath, 'kitItems', oldKitItem.id) });
  }

  const createdLocalRecipeItems: RecipeItem[] = [];
  const now = Date.now();
  for (const line of opts.recipeItems) {
    const ing = ingredientsById.get(line.ingredientId)!;
    const lineRef = doc(collection(db, basePath, 'recipeItems'));
    const cleanQty = Math.round(line.quantity * 10000) / 10000;
    const ingName = ing.name.slice(0, BLUEPRINT_LIMITS.INGREDIENT_NAME_MAX);
    ops.push({
      kind: 'set',
      ref: lineRef,
      data: {
        ownerId: ctx.uid,
        productId: targetProductId,
        ingredientId: ing.id,
        ingredientNameSnapshot: ingName,
        quantity: cleanQty,
        unit: line.unit,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
    });
    createdLocalRecipeItems.push({
      id: lineRef.id,
      ownerId: ctx.uid,
      productId: targetProductId,
      ingredientId: ing.id,
      ingredientNameSnapshot: ingName,
      quantity: cleanQty,
      unit: line.unit,
      createdAtMs: now,
      updatedAtMs: now,
    });
  }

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

  let kitCascade: ReturnType<typeof collectAffectedKitUpdates> = {
    ops: [],
    updatedKitProducts: [],
    updatedKitItems: [],
  };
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
    for (const kp of kitCascade.updatedKitProducts) {
      ctx.maps.products.set(kp.id, kp);
    }
    for (const ki of kitCascade.updatedKitItems) {
      ctx.maps.kitItems.set(ki.id, ki);
    }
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
    const ingCheck = validateRecipeLines(
      extraIngredientLines,
      ctx.maps.ingredients,
      1,
      currentCustomUnits
    );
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
    if (sanitizedCostPriceCents !== undefined) {
      createData.costPriceCents = sanitizedCostPriceCents;
    }
    ops.push({ kind: 'set', ref: productRef, data: createData });
  }

  const removedRecipeIds: string[] = [];
  for (const oldRecipeItem of existingRecipeItems) {
    removedRecipeIds.push(oldRecipeItem.id);
    ops.push({ kind: 'delete', ref: doc(db, basePath, 'recipeItems', oldRecipeItem.id) });
  }

  const removedKitItemIds: string[] = [];
  for (const oldItem of existingKitItems) {
    removedKitItemIds.push(oldItem.id);
    ops.push({ kind: 'delete', ref: doc(db, basePath, 'kitItems', oldItem.id) });
  }

  const createdLocalRecipeItems: RecipeItem[] = [];
  const now = Date.now();
  for (const ingLine of extraIngredientLines) {
    const ing = ctx.maps.ingredients.get(ingLine.ingredientId)!;
    const lineRef = doc(collection(db, basePath, 'recipeItems'));
    const cleanQty = Math.round(ingLine.quantity * 10000) / 10000;
    const ingName = ing.name.slice(0, BLUEPRINT_LIMITS.INGREDIENT_NAME_MAX);
    ops.push({
      kind: 'set',
      ref: lineRef,
      data: {
        ownerId: ctx.uid,
        productId: targetProductId,
        ingredientId: ing.id,
        ingredientNameSnapshot: ingName,
        quantity: cleanQty,
        unit: ingLine.unit,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
    });
    createdLocalRecipeItems.push({
      id: lineRef.id,
      ownerId: ctx.uid,
      productId: targetProductId,
      ingredientId: ing.id,
      ingredientNameSnapshot: ingName,
      quantity: cleanQty,
      unit: ingLine.unit,
      createdAtMs: now,
      updatedAtMs: now,
    });
  }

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
  if (sanitizedCostPriceCents !== undefined) {
    nextLocalProduct.costPriceCents = sanitizedCostPriceCents;
  }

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

  let kitCascade: ReturnType<typeof collectAffectedKitUpdates> = {
    ops: [],
    updatedKitProducts: [],
    updatedKitItems: [],
  };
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
    for (const kp of kitCascade.updatedKitProducts) {
      ctx.maps.products.set(kp.id, kp);
    }
    for (const ki of kitCascade.updatedKitItems) {
      ctx.maps.kitItems.set(ki.id, ki);
    }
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
  const productRecipeItems = Array.from(ctx.maps.recipeItems.values()).filter(
    (r) => r.productId === productId
  );
  const productKitItems = Array.from(ctx.maps.kitItems.values()).filter(
    (k) => k.kitProductId === productId
  );
  const batch = writeBatch(db);
  batch.delete(doc(db, basePath, 'products', productId));
  const removedRecipeIds: string[] = [];
  for (const item of productRecipeItems) {
    removedRecipeIds.push(item.id);
    batch.delete(doc(db, basePath, 'recipeItems', item.id));
  }
  const removedKitItemIds: string[] = [];
  for (const kItem of productKitItems) {
    removedKitItemIds.push(kItem.id);
    batch.delete(doc(db, basePath, 'kitItems', kItem.id));
  }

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

/** Cria um novo ingrediente com registro inicial no histórico de preços. */
export async function createIngredientRecord(
  ctx: LedgerSessionCtx,
  input: IngredientInput
): Promise<string> {
  const check = validateIngredientInput(input);
  if (!check.valid) throw new Error(check.errors[0]);

  const basePath = `workspaces/${ctx.workspaceId}`;
  const ingRef = doc(collection(db, basePath, 'ingredients'));
  const historyRef = doc(collection(db, basePath, 'ingredientPriceHistory'));
  const { recordedDate, ...ingFields } = check.sanitized;

  const batch = writeBatch(db);
  batch.set(ingRef, {
    ownerId: ctx.uid,
    ...ingFields,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(historyRef, {
    ownerId: ctx.uid,
    ingredientId: ingRef.id,
    ingredientNameSnapshot: ingFields.name,
    unit: ingFields.unit,
    packageQuantity: ingFields.packageQuantity,
    packagePriceCents: ingFields.packagePriceCents,
    recordedDate,
    notes: ingFields.notes || 'Cadastro inicial',
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    const now = Date.now();
    ctx.maps.ingredients.set(ingRef.id, {
      id: ingRef.id,
      ownerId: ctx.uid,
      ...ingFields,
      createdAtMs: now,
      updatedAtMs: now,
    });
    ctx.maps.ingredientPriceHistory.set(historyRef.id, {
      id: historyRef.id,
      ownerId: ctx.uid,
      ingredientId: ingRef.id,
      ingredientNameSnapshot: ingFields.name,
      unit: ingFields.unit,
      packageQuantity: ingFields.packageQuantity,
      packagePriceCents: ingFields.packagePriceCents,
      recordedDate,
      notes: ingFields.notes || 'Cadastro inicial',
      createdAtMs: now,
    });
    ctx.emitters.ingredients();
    ctx.emitters.ingredientPriceHistory();
    return ingRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${basePath}/ingredients/${ingRef.id}`);
  }
}

/** Cadastra até 50 ingredientes em lote com seu histórico de preços inicial. */
export async function createIngredientsBatchRecords(
  ctx: LedgerSessionCtx,
  inputs: IngredientInput[]
): Promise<string[]> {
  if (!inputs || inputs.length === 0) {
    throw new Error('Informe pelo menos um ingrediente para cadastrar.');
  }
  if (inputs.length > 50) {
    throw new Error('Cadastre no máximo 50 ingredientes por lote.');
  }

  const sanitizedList = inputs.map((input, idx) => {
    const check = validateIngredientInput(input);
    if (!check.valid) {
      throw new Error(`Ingrediente ${idx + 1}: ${check.errors[0]}`);
    }
    return check.sanitized;
  });

  const basePath = `workspaces/${ctx.workspaceId}`;
  const now = Date.now();
  const createdIds: string[] = [];
  const localIngredients: Ingredient[] = [];
  const localHistories: IngredientPriceHistoryEntry[] = [];
  const ops: LedgerBatchOp[] = [];

  for (const sanitized of sanitizedList) {
    const ingRef = doc(collection(db, basePath, 'ingredients'));
    const historyRef = doc(collection(db, basePath, 'ingredientPriceHistory'));
    const { recordedDate, ...ingFields } = sanitized;

    ops.push({
      kind: 'set',
      ref: ingRef,
      data: {
        ownerId: ctx.uid,
        ...ingFields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
    });
    ops.push({
      kind: 'set',
      ref: historyRef,
      data: {
        ownerId: ctx.uid,
        ingredientId: ingRef.id,
        ingredientNameSnapshot: ingFields.name,
        unit: ingFields.unit,
        packageQuantity: ingFields.packageQuantity,
        packagePriceCents: ingFields.packagePriceCents,
        recordedDate,
        notes: ingFields.notes || 'Cadastro inicial',
        createdAt: serverTimestamp(),
      },
    });

    createdIds.push(ingRef.id);
    localIngredients.push({
      id: ingRef.id,
      ownerId: ctx.uid,
      ...ingFields,
      createdAtMs: now,
      updatedAtMs: now,
    });
    localHistories.push({
      id: historyRef.id,
      ownerId: ctx.uid,
      ingredientId: ingRef.id,
      ingredientNameSnapshot: ingFields.name,
      unit: ingFields.unit,
      packageQuantity: ingFields.packageQuantity,
      packagePriceCents: ingFields.packagePriceCents,
      recordedDate,
      notes: ingFields.notes || 'Cadastro inicial',
      createdAtMs: now,
    });
  }

  try {
    await commitChunkedOps(ops);
    for (const ing of localIngredients) ctx.maps.ingredients.set(ing.id, ing);
    for (const hist of localHistories) ctx.maps.ingredientPriceHistory.set(hist.id, hist);
    ctx.emitters.ingredients();
    ctx.emitters.ingredientPriceHistory();
    return createdIds;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${basePath}/ingredients`);
  }
}

/** Atualiza um ingrediente, registra histórico quando há alteração de preço/medida e recalcula receitas/kits afetados. */
export async function updateIngredientRecord(
  ctx: LedgerSessionCtx,
  ingredientId: string,
  input: IngredientInput,
  options?: { forceLogHistory?: boolean }
): Promise<void> {
  const check = validateIngredientInput(input);
  if (!check.valid) throw new Error(check.errors[0]);

  const existingIng = ctx.maps.ingredients.get(ingredientId);
  if (!existingIng) throw new Error('Ingrediente não encontrado.');

  const basePath = `workspaces/${ctx.workspaceId}`;
  const { recordedDate, ...ingFields } = check.sanitized;
  const priceOrMeasureChanged =
    existingIng.packagePriceCents !== ingFields.packagePriceCents ||
    existingIng.packageQuantity !== ingFields.packageQuantity ||
    existingIng.unit !== ingFields.unit;
  const shouldLogHistory = Boolean(options?.forceLogHistory) || priceOrMeasureChanged;

  const updatedIngredient: Ingredient = {
    ...existingIng,
    ...ingFields,
    updatedAtMs: Date.now(),
  };
  const nextIngredientsMap = new Map(ctx.maps.ingredients);
  nextIngredientsMap.set(ingredientId, updatedIngredient);

  const allRecipeItems = Array.from(ctx.maps.recipeItems.values());
  const affectedRecipeItems = allRecipeItems.filter((r) => r.ingredientId === ingredientId);
  const affectedProductIds = Array.from(new Set(affectedRecipeItems.map((r) => r.productId)));

  const ops: LedgerBatchOp[] = [
    {
      kind: 'update',
      ref: doc(db, basePath, 'ingredients', ingredientId),
      data: {
        ...ingFields,
        updatedAt: serverTimestamp(),
      },
    },
  ];

  let createdHistoryEntry: IngredientPriceHistoryEntry | null = null;
  if (shouldLogHistory) {
    const historyRef = doc(collection(db, basePath, 'ingredientPriceHistory'));
    const noteText =
      ingFields.notes || (priceOrMeasureChanged ? 'Atualização de preço' : 'Registro de preço');
    ops.push({
      kind: 'set',
      ref: historyRef,
      data: {
        ownerId: ctx.uid,
        ingredientId,
        ingredientNameSnapshot: ingFields.name,
        unit: ingFields.unit,
        packageQuantity: ingFields.packageQuantity,
        packagePriceCents: ingFields.packagePriceCents,
        recordedDate,
        notes: noteText.slice(0, BLUEPRINT_LIMITS.INGREDIENT_NOTES_MAX),
        createdAt: serverTimestamp(),
      },
    });
    createdHistoryEntry = {
      id: historyRef.id,
      ownerId: ctx.uid,
      ingredientId,
      ingredientNameSnapshot: ingFields.name,
      unit: ingFields.unit,
      packageQuantity: ingFields.packageQuantity,
      packagePriceCents: ingFields.packagePriceCents,
      recordedDate,
      notes: noteText.slice(0, BLUEPRINT_LIMITS.INGREDIENT_NOTES_MAX),
      createdAtMs: Date.now(),
    };
  }

  if (existingIng.name !== ingFields.name) {
    for (const r of affectedRecipeItems) {
      ops.push({
        kind: 'update',
        ref: doc(db, basePath, 'recipeItems', r.id),
        data: {
          ingredientNameSnapshot: ingFields.name,
          updatedAt: serverTimestamp(),
        },
      });
    }
  }

  const updatedProductsLocal: Product[] = [];
  const directAffectedKitIds = new Set<string>();
  const nextProductsMap = new Map(ctx.maps.products);
  const currentCustomUnits = Array.from(ctx.maps.customUnits.values());
  const recipeLinesByProductId = new Map<string, RecipeItem[]>();
  for (const r of allRecipeItems) {
    const list = recipeLinesByProductId.get(r.productId);
    if (list) list.push(r);
    else recipeLinesByProductId.set(r.productId, [r]);
  }
  const now = Date.now();
  for (const prodId of affectedProductIds) {
    const prod = ctx.maps.products.get(prodId);
    if (!prod) continue;
    if (prod.isKit) {
      directAffectedKitIds.add(prodId);
      continue;
    }
    const prodLines = recipeLinesByProductId.get(prodId) ?? [];
    const summary = computeRecipeCostSummary(
      prodLines,
      nextIngredientsMap,
      prod.recipeYield ?? 1,
      currentCustomUnits
    );
    if (!summary.hasIncompatibleUnits && summary.missingIngredientsCount === 0) {
      ops.push({
        kind: 'update',
        ref: doc(db, basePath, 'products', prodId),
        data: {
          costPriceCents: summary.unitCostCents,
          updatedAt: serverTimestamp(),
        },
      });
      const nextProd: Product = {
        ...prod,
        costPriceCents: summary.unitCostCents,
        updatedAtMs: now,
      };
      nextProductsMap.set(prodId, nextProd);
      updatedProductsLocal.push(nextProd);
    }
  }

  const kitCascade = collectAffectedKitUpdates(
    ctx.maps,
    nextProductsMap,
    new Set(updatedProductsLocal.map((p) => p.id)),
    basePath,
    now,
    undefined,
    allRecipeItems,
    nextIngredientsMap,
    directAffectedKitIds
  );
  for (const kop of kitCascade.ops) {
    if (kop.kind !== 'delete') {
      ops.push(kop);
    }
  }

  try {
    await commitChunkedOps(ops);
    ctx.maps.ingredients.set(ingredientId, updatedIngredient);
    if (createdHistoryEntry) {
      ctx.maps.ingredientPriceHistory.set(createdHistoryEntry.id, createdHistoryEntry);
    }
    if (existingIng.name !== ingFields.name) {
      for (const r of affectedRecipeItems) {
        ctx.maps.recipeItems.set(r.id, {
          ...r,
          ingredientNameSnapshot: ingFields.name,
          updatedAtMs: now,
        });
      }
      ctx.emitters.recipeItems();
    }
    for (const p of updatedProductsLocal) ctx.maps.products.set(p.id, p);
    for (const kp of kitCascade.updatedKitProducts) ctx.maps.products.set(kp.id, kp);
    for (const ki of kitCascade.updatedKitItems) ctx.maps.kitItems.set(ki.id, ki);
    ctx.emitters.ingredients();
    if (createdHistoryEntry) ctx.emitters.ingredientPriceHistory();
    if (updatedProductsLocal.length > 0 || kitCascade.updatedKitProducts.length > 0) {
      ctx.emitters.products();
    }
    if (kitCascade.updatedKitItems.length > 0) ctx.emitters.kitItems();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${basePath}/ingredients/${ingredientId}`);
  }
}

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
        query(collection(db, basePath, 'ingredientPriceHistory'), where('ingredientId', '==', ingredientId))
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

/** Registra compra em lote de ingredientes, atualizando custos de receitas e kits afetados. */
export async function registerIngredientsPurchaseRecord(
  ctx: LedgerSessionCtx,
  input: IngredientPurchaseInput
): Promise<{
  updatedIngredientsCount: number;
  affectedProductsCount: number;
  totalSpentCents: number;
}> {
  const allRecipeItems = Array.from(ctx.maps.recipeItems.values());
  const currentCustomUnits = Array.from(ctx.maps.customUnits.values());
  const validation = validateBulkIngredientPurchase(
    input,
    ctx.maps.ingredients,
    allRecipeItems,
    currentCustomUnits
  );
  if (!validation.valid) throw new Error(validation.errors[0]);

  const basePath = `workspaces/${ctx.workspaceId}`;
  const now = Date.now();
  const nextIngredientsMap = new Map(ctx.maps.ingredients);
  const touchedIngredientIds = new Set<string>();
  const ops: LedgerBatchOp[] = [];
  const updatedIngredientsLocal: Ingredient[] = [];
  const createdHistoryLocal: IngredientPriceHistoryEntry[] = [];

  for (const line of validation.normalizedLines) {
    const existingIng = line.ingredient;
    touchedIngredientIds.add(existingIng.id);

    const nextIng: Ingredient = {
      ...existingIng,
      unit: line.unit,
      packageQuantity: line.packageQuantity,
      packagePriceCents: line.packagePriceCents,
      updatedAtMs: now,
    };
    nextIngredientsMap.set(existingIng.id, nextIng);
    updatedIngredientsLocal.push(nextIng);

    ops.push({
      kind: 'update',
      ref: doc(db, basePath, 'ingredients', existingIng.id),
      data: {
        name: existingIng.name,
        unit: line.unit,
        packageQuantity: line.packageQuantity,
        packagePriceCents: line.packagePriceCents,
        notes: existingIng.notes,
        updatedAt: serverTimestamp(),
      },
    });

    const historyRef = doc(collection(db, basePath, 'ingredientPriceHistory'));
    ops.push({
      kind: 'set',
      ref: historyRef,
      data: {
        ownerId: ctx.uid,
        ingredientId: existingIng.id,
        ingredientNameSnapshot: existingIng.name,
        unit: line.unit,
        packageQuantity: line.packageQuantity,
        packagePriceCents: line.packagePriceCents,
        recordedDate: validation.purchaseDate,
        notes: line.historyNotes,
        createdAt: serverTimestamp(),
      },
    });

    createdHistoryLocal.push({
      id: historyRef.id,
      ownerId: ctx.uid,
      ingredientId: existingIng.id,
      ingredientNameSnapshot: existingIng.name,
      unit: line.unit,
      packageQuantity: line.packageQuantity,
      packagePriceCents: line.packagePriceCents,
      recordedDate: validation.purchaseDate,
      notes: line.historyNotes,
      createdAtMs: now,
    });
  }

  const affectedProductIds = Array.from(
    new Set(allRecipeItems.filter((r) => touchedIngredientIds.has(r.ingredientId)).map((r) => r.productId))
  );

  const updatedProductsLocal: Product[] = [];
  const directAffectedKitIds = new Set<string>();
  const nextProductsMap = new Map(ctx.maps.products);
  const recipeLinesByProductId = new Map<string, RecipeItem[]>();
  for (const r of allRecipeItems) {
    const list = recipeLinesByProductId.get(r.productId);
    if (list) list.push(r);
    else recipeLinesByProductId.set(r.productId, [r]);
  }
  for (const prodId of affectedProductIds) {
    const prod = ctx.maps.products.get(prodId);
    if (!prod) continue;
    if (prod.isKit) {
      directAffectedKitIds.add(prodId);
      continue;
    }
    const prodLines = recipeLinesByProductId.get(prodId) ?? [];
    const summary = computeRecipeCostSummary(
      prodLines,
      nextIngredientsMap,
      prod.recipeYield ?? 1,
      currentCustomUnits
    );
    if (!summary.hasIncompatibleUnits && summary.missingIngredientsCount === 0) {
      ops.push({
        kind: 'update',
        ref: doc(db, basePath, 'products', prodId),
        data: {
          costPriceCents: summary.unitCostCents,
          updatedAt: serverTimestamp(),
        },
      });
      const nextProd: Product = {
        ...prod,
        costPriceCents: summary.unitCostCents,
        updatedAtMs: now,
      };
      nextProductsMap.set(prodId, nextProd);
      updatedProductsLocal.push(nextProd);
    }
  }

  const kitCascade = collectAffectedKitUpdates(
    ctx.maps,
    nextProductsMap,
    new Set(updatedProductsLocal.map((p) => p.id)),
    basePath,
    now,
    undefined,
    allRecipeItems,
    nextIngredientsMap,
    directAffectedKitIds
  );
  for (const kop of kitCascade.ops) {
    if (kop.kind !== 'delete') {
      ops.push(kop);
    }
  }

  try {
    await commitChunkedOps(ops);
    for (const ing of updatedIngredientsLocal) ctx.maps.ingredients.set(ing.id, ing);
    for (const entry of createdHistoryLocal) ctx.maps.ingredientPriceHistory.set(entry.id, entry);
    for (const prod of updatedProductsLocal) ctx.maps.products.set(prod.id, prod);
    for (const kp of kitCascade.updatedKitProducts) ctx.maps.products.set(kp.id, kp);
    for (const ki of kitCascade.updatedKitItems) ctx.maps.kitItems.set(ki.id, ki);

    ctx.emitters.ingredients();
    ctx.emitters.ingredientPriceHistory();
    if (updatedProductsLocal.length > 0 || kitCascade.updatedKitProducts.length > 0) {
      ctx.emitters.products();
    }
    if (kitCascade.updatedKitItems.length > 0) ctx.emitters.kitItems();

    const affectedUniqueCount = new Set([
      ...updatedProductsLocal.map((p) => p.id),
      ...kitCascade.updatedKitProducts.map((p) => p.id),
    ]).size;

    return {
      updatedIngredientsCount: updatedIngredientsLocal.length,
      affectedProductsCount: affectedUniqueCount,
      totalSpentCents: validation.totalSpentCents,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${basePath}/ingredients`);
  }
}
