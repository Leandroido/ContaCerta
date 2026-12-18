/**
 * Serviço de atualização de ingredientes com histórico opcional e recálculo em cascata de receitas/kits.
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
import type { Ingredient, IngredientInput, IngredientPriceHistoryEntry } from '@/src/types/ledger';
import { BLUEPRINT_LIMITS, validateIngredientInput } from '@/src/utils/ledger';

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

  const ops: LedgerBatchOp[] = [{
    kind: 'update',
    ref: doc(db, basePath, 'ingredients', ingredientId),
    data: { ...ingFields, updatedAt: serverTimestamp() },
  }];

  let createdHistoryEntry: IngredientPriceHistoryEntry | null = null;
  if (shouldLogHistory) {
    const notes = (ingFields.notes || (priceOrMeasureChanged ? 'Atualização de preço' : 'Registro de preço'))
      .slice(0, BLUEPRINT_LIMITS.INGREDIENT_NOTES_MAX);
    const hist = buildIngredientHistoryOp({
      basePath, uid: ctx.uid, ingredientId, ingredientNameSnapshot: ingFields.name,
      unit: ingFields.unit, packageQuantity: ingFields.packageQuantity,
      packagePriceCents: ingFields.packagePriceCents, recordedDate, notes, now,
    });
    ops.push(hist.op);
    createdHistoryEntry = hist.localHistory;
  }

  const renamed = existingIng.name !== ingFields.name;
  if (renamed) {
    for (const r of affectedRecipeItems) {
      ops.push({ kind: 'update', ref: doc(db, basePath, 'recipeItems', r.id), data: { ingredientNameSnapshot: ingFields.name, updatedAt: serverTimestamp() } });
    }
  }

  const recalc = recalculateRecipeProductsAndKits({
    maps: ctx.maps, basePath, now, targetProductIds: affectedProductIds,
    nextIngredientsMap, allRecipeItems, customUnits: Array.from(ctx.maps.customUnits.values()),
  });
  ops.push(...recalc.ops);

  try {
    await commitChunkedOps(ops);
    ctx.maps.ingredients.set(ingredientId, updatedIngredient);
    if (createdHistoryEntry) ctx.maps.ingredientPriceHistory.set(createdHistoryEntry.id, createdHistoryEntry);
    if (renamed) {
      for (const r of affectedRecipeItems) {
        ctx.maps.recipeItems.set(r.id, { ...r, ingredientNameSnapshot: ingFields.name, updatedAtMs: now });
      }
      ctx.emitters.recipeItems();
    }
    ctx.emitters.ingredients();
    if (createdHistoryEntry) ctx.emitters.ingredientPriceHistory();
    applyIngredientRecalcToCtx(ctx, recalc);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${basePath}/ingredients/${ingredientId}`);
  }
}
