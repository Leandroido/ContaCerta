/**
 * Recálculo em cascata de custos de receitas e kits após alteração de unidade personalizada.
 */
import { doc, serverTimestamp } from 'firebase/firestore';
import { db } from '@/src/services/firebase';
import type { LedgerBatchOp } from '@/src/services/firestoreMappers';
import { collectAffectedKitUpdates, type KitCascadeResult } from '@/src/services/ledger/kitCostCascade';
import type { LedgerMaps } from '@/src/services/ledger/ledgerTypes';
import type { CustomUnit, Ingredient, KitItem, Product, RecipeItem } from '@/src/types/ledger';
import { computeRecipeCostSummary } from '@/src/utils/ledger';

/** Remove updates duplicados para o mesmo documento preservando a última operação escrita. */
export function dedupeUpdateOps(ops: ReadonlyArray<LedgerBatchOp>): LedgerBatchOp[] {
  const finalOps: LedgerBatchOp[] = [];
  const seenUpdatePaths = new Set<string>();
  for (let i = ops.length - 1; i >= 0; i -= 1) {
    const op = ops[i];
    if (op.kind === 'update') {
      if (seenUpdatePaths.has(op.ref.path)) continue;
      seenUpdatePaths.add(op.ref.path);
    }
    finalOps.unshift(op);
  }
  return finalOps;
}

/** Recalcula custos de produtos com receita e propaga alterações para kits dependentes. */
export function recalculateRecipesAndKitsForUnit(opts: {
  maps: LedgerMaps;
  basePath: string;
  newCode: string;
  now: number;
  conversionChanged: boolean;
  nextCustomUnitsMap: Map<string, CustomUnit>;
  nextProductsMap: Map<string, Product>;
  updatedProductsMap: Map<string, Product>;
  updatedIngredientsLocal: Ingredient[];
  updatedRecipesMap: Map<string, RecipeItem>;
  updatedKitItemsMap: Map<string, KitItem>;
}): { ops: LedgerBatchOp[]; kitCascade: KitCascadeResult } {
  const ops: LedgerBatchOp[] = [];
  const nextCustomUnitsList = Array.from(opts.nextCustomUnitsMap.values());
  const nextRecipeItemsList = Array.from(opts.maps.recipeItems.values()).map(
    (rec) => opts.updatedRecipesMap.get(rec.id) ?? rec
  );
  const nextKitItemsList = Array.from(opts.maps.kitItems.values()).map(
    (ki) => opts.updatedKitItemsMap.get(ki.id) ?? ki
  );
  const nextIngredientsMap = new Map(opts.maps.ingredients);
  for (const ing of opts.updatedIngredientsLocal) nextIngredientsMap.set(ing.id, ing);

  const recipeLinesByProductId = new Map<string, RecipeItem[]>();
  for (const rec of nextRecipeItemsList) {
    const list = recipeLinesByProductId.get(rec.productId) ?? [];
    list.push(rec);
    recipeLinesByProductId.set(rec.productId, list);
  }

  const changedNonKitProductIds = new Set<string>(opts.updatedProductsMap.keys());
  const initialKitsToRecalc = new Set<string>();

  for (const prod of opts.nextProductsMap.values()) {
    if (prod.isKit) {
      if (opts.conversionChanged) initialKitsToRecalc.add(prod.id);
      continue;
    }
    const prodRecipes = recipeLinesByProductId.get(prod.id);
    if (!prodRecipes?.length) continue;

    const summary = computeRecipeCostSummary(prodRecipes, nextIngredientsMap, prod.recipeYield ?? 1, nextCustomUnitsList);
    if (summary.hasIncompatibleUnits || summary.missingIngredientsCount > 0 || summary.unitCostCents === prod.costPriceCents) {
      continue;
    }

    const productUpdateData: Record<string, unknown> = { costPriceCents: summary.unitCostCents, updatedAt: serverTimestamp() };
    if (opts.updatedProductsMap.has(prod.id)) productUpdateData.unit = opts.newCode;
    ops.push({ kind: 'update', ref: doc(db, opts.basePath, 'products', prod.id), data: productUpdateData });
    const nextProd: Product = { ...prod, costPriceCents: summary.unitCostCents, updatedAtMs: opts.now };
    opts.nextProductsMap.set(prod.id, nextProd);
    opts.updatedProductsMap.set(prod.id, nextProd);
    changedNonKitProductIds.add(prod.id);
  }

  const kitCascade = collectAffectedKitUpdates(
    opts.maps, opts.nextProductsMap, changedNonKitProductIds, opts.basePath, opts.now,
    nextKitItemsList, nextRecipeItemsList, nextIngredientsMap, initialKitsToRecalc, nextCustomUnitsList
  );
  ops.push(...kitCascade.ops);
  return { ops, kitCascade };
}
