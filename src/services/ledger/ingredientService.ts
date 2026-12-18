/**
 * Serviço de persistência para insumos, lote de entrada, histórico de preços e compras em lote.
 */
import { collection, doc, getDocs, query, serverTimestamp, where } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '@/src/services/firebase';
import {
  commitChunkedOps,
  mapIngredientPriceHistoryDoc,
  type LedgerBatchOp,
} from '@/src/services/firestoreMappers';
import {
  applyKitCascadeToMaps,
  recalculateRecipeProductsAndKits,
} from '@/src/services/ledger/kitCostCascade';
import type { LedgerSessionCtx } from '@/src/services/ledger/ledgerTypes';
import type { Ingredient, IngredientInput, IngredientPriceHistoryEntry } from '@/src/types/ledger';
import { pruneCollectionItems } from '@/src/utils/collectionSync';
import {
  validateBulkIngredientPurchase,
  type IngredientPurchaseInput,
} from '@/src/utils/ingredientAnalytics';
import { BLUEPRINT_LIMITS, validateIngredientInput } from '@/src/utils/ledger';

function buildIngredientCreationPayload(
  basePath: string,
  uid: string,
  sanitized: IngredientInput & { recordedDate: string },
  now: number
): {
  ops: LedgerBatchOp[];
  localIngredient: Ingredient;
  localHistory: IngredientPriceHistoryEntry;
} {
  const ingRef = doc(collection(db, basePath, 'ingredients'));
  const historyRef = doc(collection(db, basePath, 'ingredientPriceHistory'));
  const { recordedDate, ...ingFields } = sanitized;
  const noteText = ingFields.notes || 'Cadastro inicial';

  const ops: LedgerBatchOp[] = [
    {
      kind: 'set',
      ref: ingRef,
      data: {
        ownerId: uid,
        ...ingFields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
    },
    {
      kind: 'set',
      ref: historyRef,
      data: {
        ownerId: uid,
        ingredientId: ingRef.id,
        ingredientNameSnapshot: ingFields.name,
        unit: ingFields.unit,
        packageQuantity: ingFields.packageQuantity,
        packagePriceCents: ingFields.packagePriceCents,
        recordedDate,
        notes: noteText,
        createdAt: serverTimestamp(),
      },
    },
  ];

  return {
    ops,
    localIngredient: {
      id: ingRef.id,
      ownerId: uid,
      ...ingFields,
      createdAtMs: now,
      updatedAtMs: now,
    },
    localHistory: {
      id: historyRef.id,
      ownerId: uid,
      ingredientId: ingRef.id,
      ingredientNameSnapshot: ingFields.name,
      unit: ingFields.unit,
      packageQuantity: ingFields.packageQuantity,
      packagePriceCents: ingFields.packagePriceCents,
      recordedDate,
      notes: noteText,
      createdAtMs: now,
    },
  };
}

/** Cria um novo ingrediente com registro inicial no histórico de preços. */
export async function createIngredientRecord(
  ctx: LedgerSessionCtx,
  input: IngredientInput
): Promise<string> {
  const check = validateIngredientInput(input);
  if (!check.valid) throw new Error(check.errors[0]);

  const basePath = `workspaces/${ctx.workspaceId}`;
  const built = buildIngredientCreationPayload(basePath, ctx.uid, check.sanitized, Date.now());

  try {
    await commitChunkedOps(built.ops);
    ctx.maps.ingredients.set(built.localIngredient.id, built.localIngredient);
    ctx.maps.ingredientPriceHistory.set(built.localHistory.id, built.localHistory);
    ctx.emitters.ingredients();
    ctx.emitters.ingredientPriceHistory();
    return built.localIngredient.id;
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `${basePath}/ingredients/${built.localIngredient.id}`
    );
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
    if (!check.valid) throw new Error(`Ingrediente ${idx + 1}: ${check.errors[0]}`);
    return check.sanitized;
  });

  const basePath = `workspaces/${ctx.workspaceId}`;
  const now = Date.now();
  const ops: LedgerBatchOp[] = [];
  const localIngredients: Ingredient[] = [];
  const localHistories: IngredientPriceHistoryEntry[] = [];

  for (const sanitized of sanitizedList) {
    const built = buildIngredientCreationPayload(basePath, ctx.uid, sanitized, now);
    ops.push(...built.ops);
    localIngredients.push(built.localIngredient);
    localHistories.push(built.localHistory);
  }

  try {
    await commitChunkedOps(ops);
    for (const ing of localIngredients) ctx.maps.ingredients.set(ing.id, ing);
    for (const hist of localHistories) ctx.maps.ingredientPriceHistory.set(hist.id, hist);
    ctx.emitters.ingredients();
    ctx.emitters.ingredientPriceHistory();
    return localIngredients.map((ing) => ing.id);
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
  const now = Date.now();
  const { recordedDate, ...ingFields } = check.sanitized;
  const priceOrMeasureChanged =
    existingIng.packagePriceCents !== ingFields.packagePriceCents ||
    existingIng.packageQuantity !== ingFields.packageQuantity ||
    existingIng.unit !== ingFields.unit;
  const shouldLogHistory = Boolean(options?.forceLogHistory) || priceOrMeasureChanged;

  const updatedIngredient: Ingredient = { ...existingIng, ...ingFields, updatedAtMs: now };
  const nextIngredientsMap = new Map(ctx.maps.ingredients);
  nextIngredientsMap.set(ingredientId, updatedIngredient);

  const allRecipeItems = Array.from(ctx.maps.recipeItems.values());
  const affectedRecipeItems = allRecipeItems.filter((r) => r.ingredientId === ingredientId);
  const affectedProductIds = Array.from(new Set(affectedRecipeItems.map((r) => r.productId)));

  const ops: LedgerBatchOp[] = [
    {
      kind: 'update',
      ref: doc(db, basePath, 'ingredients', ingredientId),
      data: { ...ingFields, updatedAt: serverTimestamp() },
    },
  ];

  let createdHistoryEntry: IngredientPriceHistoryEntry | null = null;
  if (shouldLogHistory) {
    const historyRef = doc(collection(db, basePath, 'ingredientPriceHistory'));
    const noteText = (
      ingFields.notes || (priceOrMeasureChanged ? 'Atualização de preço' : 'Registro de preço')
    ).slice(0, BLUEPRINT_LIMITS.INGREDIENT_NOTES_MAX);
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
        notes: noteText,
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
      notes: noteText,
      createdAtMs: now,
    };
  }

  if (existingIng.name !== ingFields.name) {
    for (const r of affectedRecipeItems) {
      ops.push({
        kind: 'update',
        ref: doc(db, basePath, 'recipeItems', r.id),
        data: { ingredientNameSnapshot: ingFields.name, updatedAt: serverTimestamp() },
      });
    }
  }

  const recalc = recalculateRecipeProductsAndKits({
    maps: ctx.maps,
    basePath,
    now,
    targetProductIds: affectedProductIds,
    nextIngredientsMap,
    allRecipeItems,
    customUnits: Array.from(ctx.maps.customUnits.values()),
  });
  ops.push(...recalc.ops);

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
    for (const p of recalc.updatedProductsLocal) ctx.maps.products.set(p.id, p);
    applyKitCascadeToMaps(ctx.maps, recalc.kitCascade);
    ctx.emitters.ingredients();
    if (createdHistoryEntry) ctx.emitters.ingredientPriceHistory();
    if (recalc.updatedProductsLocal.length > 0 || recalc.kitCascade.updatedKitProducts.length > 0) {
      ctx.emitters.products();
    }
    if (recalc.kitCascade.updatedKitItems.length > 0) ctx.emitters.kitItems();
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
  const recalc = recalculateRecipeProductsAndKits({
    maps: ctx.maps,
    basePath,
    now,
    targetProductIds: affectedProductIds,
    nextIngredientsMap,
    allRecipeItems,
    customUnits: currentCustomUnits,
  });
  ops.push(...recalc.ops);

  try {
    await commitChunkedOps(ops);
    for (const ing of updatedIngredientsLocal) ctx.maps.ingredients.set(ing.id, ing);
    for (const entry of createdHistoryLocal) ctx.maps.ingredientPriceHistory.set(entry.id, entry);
    for (const prod of recalc.updatedProductsLocal) ctx.maps.products.set(prod.id, prod);
    applyKitCascadeToMaps(ctx.maps, recalc.kitCascade);

    ctx.emitters.ingredients();
    ctx.emitters.ingredientPriceHistory();
    if (recalc.updatedProductsLocal.length > 0 || recalc.kitCascade.updatedKitProducts.length > 0) {
      ctx.emitters.products();
    }
    if (recalc.kitCascade.updatedKitItems.length > 0) ctx.emitters.kitItems();

    const affectedUniqueCount = new Set([
      ...recalc.updatedProductsLocal.map((p) => p.id),
      ...recalc.kitCascade.updatedKitProducts.map((p) => p.id),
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
