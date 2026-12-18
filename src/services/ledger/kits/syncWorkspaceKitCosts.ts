import { commitChunkedOps, type LedgerBatchOp } from '@/src/services/firestoreMappers';
import type { LedgerMaps } from '@/src/services/ledger/ledgerTypes';
import { buildKitCostUpdateOp, indexKitAndRecipeLines } from '@/src/services/ledger/kits/kitCascadeHelpers';
import { computeKitPricingSummary } from '@/src/utils/ledger';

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

  const { kitLinesByKitId, recipeLinesByProductId } =
    indexKitAndRecipeLines(allKitItems, Array.from(maps.recipeItems.values()));
  const activeCustomUnits = Array.from(maps.customUnits.values());
  const updatesToApply: Array<{ kitId: string; newCostPriceCents?: number }> = [];

  for (const kitProd of kitProducts) {
    const kitLines = kitLinesByKitId.get(kitProd.id);
    if (!kitLines || kitLines.length === 0) continue;
    const summary = computeKitPricingSummary(
      kitLines, maps.products, kitProd.kitPricingMode ?? 'sum',
      recipeLinesByProductId.get(kitProd.id) ?? [], maps.ingredients, activeCustomUnits
    );
    if (summary.costPriceCents !== kitProd.costPriceCents) {
      updatesToApply.push({ kitId: kitProd.id, newCostPriceCents: summary.costPriceCents });
    }
  }

  if (updatesToApply.length === 0) return;

  for (const update of updatesToApply) {
    const existing = maps.products.get(update.kitId);
    if (existing) maps.products.set(update.kitId, { ...existing, costPriceCents: update.newCostPriceCents });
  }
  emitProducts();

  const basePath = `workspaces/${workspaceId}`;
  const ops: LedgerBatchOp[] = updatesToApply.map((u) => buildKitCostUpdateOp(basePath, u.kitId, u.newCostPriceCents));
  await commitChunkedOps(ops);
}
