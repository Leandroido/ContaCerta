/**
 * Serviço de recálculo em cascata de custos de receitas e kits de produtos no Firestore.
 */
import { deleteField, doc, serverTimestamp } from 'firebase/firestore';
import { db } from '@/src/services/firebase';
import { commitChunkedOps, type LedgerBatchOp } from '@/src/services/firestoreMappers';
import type { LedgerMaps } from '@/src/services/ledger/ledgerTypes';
import type { CustomUnit, Ingredient, KitItem, Product, RecipeItem } from '@/src/types/ledger';
import { BLUEPRINT_LIMITS, computeKitPricingSummary, computeRecipeCostSummary } from '@/src/utils/ledger';

export interface KitCascadeResult {
  ops: LedgerBatchOp[];
  updatedKitProducts: Product[];
  updatedKitItems: KitItem[];
}

/** Aplica nos mapas locais as atualizações de kits e componentes retornadas pelo recálculo em cascata. */
export function applyKitCascadeToMaps(maps: LedgerMaps, kitCascade: KitCascadeResult): void {
  for (const kp of kitCascade.updatedKitProducts) {
    maps.products.set(kp.id, kp);
  }
  for (const ki of kitCascade.updatedKitItems) {
    maps.kitItems.set(ki.id, ki);
  }
}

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
    if (summary.costPriceCents === kitProd.costPriceCents) return;

    recalcCountByKit.set(kitId, count + 1);
    updatedKitOpsById.set(kitId, {
      kind: 'update',
      ref: doc(db, basePath, 'products', kitId),
      data: {
        costPriceCents: summary.costPriceCents !== undefined ? summary.costPriceCents : deleteField(),
        updatedAt: serverTimestamp(),
      },
    });

    const nextKitProd: Product = { ...kitProd, updatedAtMs: now };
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

/** Recalcula custos de produtos com receita afetados e propaga alterações para os kits dependentes. */
export function recalculateRecipeProductsAndKits(opts: {
  maps: LedgerMaps;
  basePath: string;
  now: number;
  targetProductIds: string[];
  nextIngredientsMap: Map<string, Ingredient>;
  allRecipeItems: RecipeItem[];
  customUnits: CustomUnit[];
}): {
  ops: LedgerBatchOp[];
  updatedProductsLocal: Product[];
  kitCascade: KitCascadeResult;
} {
  const ops: LedgerBatchOp[] = [];
  const updatedProductsLocal: Product[] = [];
  const directAffectedKitIds = new Set<string>();
  const nextProductsMap = new Map(opts.maps.products);

  const recipeLinesByProductId = new Map<string, RecipeItem[]>();
  for (const rec of opts.allRecipeItems) {
    const list = recipeLinesByProductId.get(rec.productId);
    if (list) list.push(rec);
    else recipeLinesByProductId.set(rec.productId, [rec]);
  }

  for (const prodId of opts.targetProductIds) {
    const prod = opts.maps.products.get(prodId);
    if (!prod) continue;
    if (prod.isKit) {
      directAffectedKitIds.add(prodId);
      continue;
    }

    const prodLines = recipeLinesByProductId.get(prodId) ?? [];
    const summary = computeRecipeCostSummary(
      prodLines,
      opts.nextIngredientsMap,
      prod.recipeYield ?? 1,
      opts.customUnits
    );
    if (!summary.hasIncompatibleUnits && summary.missingIngredientsCount === 0) {
      ops.push({
        kind: 'update',
        ref: doc(db, opts.basePath, 'products', prodId),
        data: {
          costPriceCents: summary.unitCostCents,
          updatedAt: serverTimestamp(),
        },
      });
      const nextProd: Product = {
        ...prod,
        costPriceCents: summary.unitCostCents,
        updatedAtMs: opts.now,
      };
      nextProductsMap.set(prodId, nextProd);
      updatedProductsLocal.push(nextProd);
    }
  }

  const kitCascade = collectAffectedKitUpdates(
    opts.maps,
    nextProductsMap,
    new Set(updatedProductsLocal.map((p) => p.id)),
    opts.basePath,
    opts.now,
    undefined,
    opts.allRecipeItems,
    opts.nextIngredientsMap,
    directAffectedKitIds,
    opts.customUnits
  );

  for (const kop of kitCascade.ops) {
    if (kop.kind !== 'delete') {
      ops.push(kop);
    }
  }

  return { ops, updatedProductsLocal, kitCascade };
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
