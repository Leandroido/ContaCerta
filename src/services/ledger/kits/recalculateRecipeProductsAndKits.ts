import type { LedgerBatchOp } from '@/src/services/firestoreMappers';
import type { LedgerMaps } from '@/src/services/ledger/ledgerTypes';
import {
  buildKitCostUpdateOp,
  indexKitAndRecipeLines,
  type KitCascadeResult,
} from '@/src/services/ledger/kits/kitCascadeHelpers';
import { collectAffectedKitUpdates } from '@/src/services/ledger/kits/collectAffectedKitUpdates';
import type { CustomUnit, Ingredient, Product, RecipeItem } from '@/src/types/ledger';
import { computeRecipeCostSummary } from '@/src/utils/ledger';

/** Recalcula custos de produtos com receita afetados e propaga alterações para os kits dependentes. */
export function recalculateRecipeProductsAndKits(opts: {
  maps: LedgerMaps;
  basePath: string;
  now: number;
  targetProductIds: string[];
  nextIngredientsMap: Map<string, Ingredient>;
  allRecipeItems: RecipeItem[];
  customUnits: CustomUnit[];
}): { ops: LedgerBatchOp[]; updatedProductsLocal: Product[]; kitCascade: KitCascadeResult } {
  const ops: LedgerBatchOp[] = [];
  const updatedProductsLocal: Product[] = [];
  const directAffectedKitIds = new Set<string>();
  const nextProductsMap = new Map(opts.maps.products);
  const { recipeLinesByProductId } = indexKitAndRecipeLines([], opts.allRecipeItems);

  for (const prodId of opts.targetProductIds) {
    const prod = opts.maps.products.get(prodId);
    if (!prod) continue;
    if (prod.isKit) {
      directAffectedKitIds.add(prodId);
      continue;
    }
    const summary = computeRecipeCostSummary(
      recipeLinesByProductId.get(prodId) ?? [],
      opts.nextIngredientsMap,
      prod.recipeYield ?? 1,
      opts.customUnits
    );
    if (!summary.hasIncompatibleUnits && summary.missingIngredientsCount === 0) {
      ops.push(buildKitCostUpdateOp(opts.basePath, prodId, summary.unitCostCents));
      const nextProd: Product = { ...prod, costPriceCents: summary.unitCostCents, updatedAtMs: opts.now };
      nextProductsMap.set(prodId, nextProd);
      updatedProductsLocal.push(nextProd);
    }
  }

  const kitCascade = collectAffectedKitUpdates(
    opts.maps, nextProductsMap, new Set(updatedProductsLocal.map((p) => p.id)),
    opts.basePath, opts.now, undefined, opts.allRecipeItems, opts.nextIngredientsMap,
    directAffectedKitIds, opts.customUnits
  );
  for (const kop of kitCascade.ops) {
    if (kop.kind !== 'delete') ops.push(kop);
  }
  return { ops, updatedProductsLocal, kitCascade };
}
