/**
 * Serviço de registro de compra em lote de ingredientes com recálculo de custos em cascata.
 */
import { doc, serverTimestamp } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '@/src/services/firebase';
import { commitChunkedOps, type LedgerBatchOp } from '@/src/services/firestoreMappers';
import {
  applyIngredientRecalcToCtx,
  buildIngredientHistoryOp,
} from '@/src/services/ledger/ingredients/ingredientPayloadBuilders';
import { recalculateRecipeProductsAndKits } from '@/src/services/ledger/kitCostCascade';
import type { LedgerSessionCtx } from '@/src/services/ledger/ledgerTypes';
import type { Ingredient, IngredientPriceHistoryEntry } from '@/src/types/ledger';
import {
  validateBulkIngredientPurchase,
  type IngredientPurchaseInput,
} from '@/src/utils/ingredientAnalytics';

/** Registra compra em lote de ingredientes, atualizando custos de receitas e kits afetados. */
export async function registerIngredientsPurchaseRecord(
  ctx: LedgerSessionCtx,
  input: IngredientPurchaseInput
): Promise<{ updatedIngredientsCount: number; affectedProductsCount: number; totalSpentCents: number }> {
  const allRecipeItems = Array.from(ctx.maps.recipeItems.values());
  const currentCustomUnits = Array.from(ctx.maps.customUnits.values());
  const validation = validateBulkIngredientPurchase(
    input, ctx.maps.ingredients, allRecipeItems, currentCustomUnits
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
      ...existingIng, unit: line.unit, packageQuantity: line.packageQuantity,
      packagePriceCents: line.packagePriceCents, updatedAtMs: now,
    };
    nextIngredientsMap.set(existingIng.id, nextIng);
    updatedIngredientsLocal.push(nextIng);

    ops.push({
      kind: 'update',
      ref: doc(db, basePath, 'ingredients', existingIng.id),
      data: {
        name: existingIng.name, unit: line.unit, packageQuantity: line.packageQuantity,
        packagePriceCents: line.packagePriceCents, notes: existingIng.notes, updatedAt: serverTimestamp(),
      },
    });

    const hist = buildIngredientHistoryOp({
      basePath, uid: ctx.uid, ingredientId: existingIng.id, ingredientNameSnapshot: existingIng.name,
      unit: line.unit, packageQuantity: line.packageQuantity, packagePriceCents: line.packagePriceCents,
      recordedDate: validation.purchaseDate, notes: line.historyNotes, now,
    });
    ops.push(hist.op);
    createdHistoryLocal.push(hist.localHistory);
  }

  const affectedProductIds = Array.from(
    new Set(allRecipeItems.filter((r) => touchedIngredientIds.has(r.ingredientId)).map((r) => r.productId))
  );
  const recalc = recalculateRecipeProductsAndKits({
    maps: ctx.maps, basePath, now, targetProductIds: affectedProductIds,
    nextIngredientsMap, allRecipeItems, customUnits: currentCustomUnits,
  });
  ops.push(...recalc.ops);

  try {
    await commitChunkedOps(ops);
    for (const ing of updatedIngredientsLocal) ctx.maps.ingredients.set(ing.id, ing);
    for (const entry of createdHistoryLocal) ctx.maps.ingredientPriceHistory.set(entry.id, entry);
    ctx.emitters.ingredients();
    ctx.emitters.ingredientPriceHistory();
    applyIngredientRecalcToCtx(ctx, recalc);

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
