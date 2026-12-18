/**
 * Coleta operações de renomeação de sigla de unidade em itens de receita e snapshots de kits.
 */
import { doc, serverTimestamp } from 'firebase/firestore';
import { db } from '@/src/services/firebase';
import type { LedgerBatchOp } from '@/src/services/firestoreMappers';
import type { LedgerMaps } from '@/src/services/ledger/ledgerTypes';
import type { KitItem, RecipeItem } from '@/src/types/ledger';

/** Resultado das operações de renomeação em receitas e kits. */
export interface UnitRenameRecipeKitResult {
  ops: LedgerBatchOp[];
  updatedRecipesMap: Map<string, RecipeItem>;
  updatedKitItemsMap: Map<string, KitItem>;
}

/** Coleta updates de renomeação em recipeItems e kitItems que referenciam a sigla antiga. */
export function collectUnitRenameRecipeKitOps(opts: {
  maps: LedgerMaps;
  basePath: string;
  oldCodeLower: string;
  newCode: string;
  now: number;
}): UnitRenameRecipeKitResult {
  const ops: LedgerBatchOp[] = [];
  const updatedRecipesMap = new Map<string, RecipeItem>();
  const updatedKitItemsMap = new Map<string, KitItem>();

  for (const rec of opts.maps.recipeItems.values()) {
    if (rec.unit.trim().toLowerCase() !== opts.oldCodeLower) continue;
    const nextRec: RecipeItem = { ...rec, unit: opts.newCode, updatedAtMs: opts.now };
    ops.push({
      kind: 'update',
      ref: doc(db, opts.basePath, 'recipeItems', rec.id),
      data: {
        ingredientId: rec.ingredientId,
        ingredientNameSnapshot: rec.ingredientNameSnapshot,
        quantity: rec.quantity,
        unit: opts.newCode,
        updatedAt: serverTimestamp(),
      },
    });
    updatedRecipesMap.set(rec.id, nextRec);
  }

  for (const ki of opts.maps.kitItems.values()) {
    if (ki.componentUnitSnapshot.trim().toLowerCase() !== opts.oldCodeLower) continue;
    const nextKi: KitItem = { ...ki, componentUnitSnapshot: opts.newCode, updatedAtMs: opts.now };
    ops.push({
      kind: 'update',
      ref: doc(db, opts.basePath, 'kitItems', ki.id),
      data: {
        componentProductId: ki.componentProductId,
        componentProductNameSnapshot: ki.componentProductNameSnapshot,
        componentUnitSnapshot: opts.newCode,
        quantity: ki.quantity,
        updatedAt: serverTimestamp(),
      },
    });
    updatedKitItemsMap.set(ki.id, nextKi);
  }

  return { ops, updatedRecipesMap, updatedKitItemsMap };
}
