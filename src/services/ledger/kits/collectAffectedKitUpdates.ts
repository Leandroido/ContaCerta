import type { LedgerBatchOp } from '@/src/services/firestoreMappers';
import type { LedgerMaps } from '@/src/services/ledger/ledgerTypes';
import {
  buildKitCostUpdateOp,
  buildKitItemSnapshotOp,
  indexKitAndRecipeLines,
  type KitCascadeResult,
} from '@/src/services/ledger/kits/kitCascadeHelpers';
import type { CustomUnit, Ingredient, KitItem, Product, RecipeItem } from '@/src/types/ledger';
import { BLUEPRINT_LIMITS, computeKitPricingSummary } from '@/src/utils/ledger';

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
): KitCascadeResult {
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
  const { kitLinesByKitId, kitItemsByComponentId, recipeLinesByProductId } =
    indexKitAndRecipeLines(allKitItems, allRecipeItems);

  const queue: string[] = Array.from(changedComponentIds);
  const recalcCountByKit = new Map<string, number>();

  function recalculateKit(kitId: string) {
    const count = recalcCountByKit.get(kitId) ?? 0;
    if (count >= 25) return;
    const kitProd = nextProductsMap.get(kitId);
    if (!kitProd || !kitProd.isKit) return;
    const kitLines = kitLinesByKitId.get(kitId);
    if (!kitLines || kitLines.length === 0) return;

    const summary = computeKitPricingSummary(
      kitLines, nextProductsMap, kitProd.kitPricingMode ?? 'sum',
      recipeLinesByProductId.get(kitId) ?? [], activeIngredientsMap, activeCustomUnits
    );
    if (summary.costPriceCents === kitProd.costPriceCents) return;

    recalcCountByKit.set(kitId, count + 1);
    updatedKitOpsById.set(kitId, buildKitCostUpdateOp(basePath, kitId, summary.costPriceCents));
    const nextKitProd: Product = { ...kitProd, updatedAtMs: now };
    if (summary.costPriceCents !== undefined) nextKitProd.costPriceCents = summary.costPriceCents;
    else delete nextKitProd.costPriceCents;

    nextProductsMap.set(kitId, nextKitProd);
    updatedKitProductsById.set(kitId, nextKitProd);
    queue.push(kitId);
  }

  for (const kitId of initialKits) recalculateKit(kitId);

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
          ops.push(buildKitItemSnapshotOp(basePath, item.id, nextNameSnap, nextUnitSnap));
          updatedKitItemsById.set(item.id, {
            ...item, componentProductNameSnapshot: nextNameSnap, componentUnitSnapshot: nextUnitSnap, updatedAtMs: now,
          });
        }
      }
    }
    for (const kitId of directParentKitIds) recalculateKit(kitId);
  }

  ops.push(...updatedKitOpsById.values());
  return { ops, updatedKitProducts: Array.from(updatedKitProductsById.values()), updatedKitItems: Array.from(updatedKitItemsById.values()) };
}
