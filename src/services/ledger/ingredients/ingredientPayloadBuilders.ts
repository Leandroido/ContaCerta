/**
 * Construtores de payload e aplicação de cascata de custos para operações de ingredientes.
 */
import { collection, doc, serverTimestamp } from 'firebase/firestore';
import { db } from '@/src/services/firebase';
import type { LedgerBatchOp } from '@/src/services/firestoreMappers';
import {
  applyKitCascadeToMaps,
  type recalculateRecipeProductsAndKits,
} from '@/src/services/ledger/kitCostCascade';
import type { LedgerSessionCtx } from '@/src/services/ledger/ledgerTypes';
import type {
  Ingredient,
  IngredientInput,
  IngredientPriceHistoryEntry,
  MeasureUnit,
} from '@/src/types/ledger';

/** Cria operação Firestore e registro local imutável de histórico de preço de ingrediente. */
export function buildIngredientHistoryOp(params: {
  basePath: string;
  uid: string;
  ingredientId: string;
  ingredientNameSnapshot: string;
  unit: MeasureUnit;
  packageQuantity: number;
  packagePriceCents: number;
  recordedDate: string;
  notes: string;
  now: number;
}): { op: LedgerBatchOp; localHistory: IngredientPriceHistoryEntry } {
  const historyRef = doc(collection(db, params.basePath, 'ingredientPriceHistory'));
  const shared = {
    ownerId: params.uid,
    ingredientId: params.ingredientId,
    ingredientNameSnapshot: params.ingredientNameSnapshot,
    unit: params.unit,
    packageQuantity: params.packageQuantity,
    packagePriceCents: params.packagePriceCents,
    recordedDate: params.recordedDate,
    notes: params.notes,
  };
  return {
    op: { kind: 'set', ref: historyRef, data: { ...shared, createdAt: serverTimestamp() } },
    localHistory: { id: historyRef.id, ...shared, createdAtMs: params.now },
  };
}

/** Constrói lote de criação de ingrediente + entrada inicial no histórico de preços. */
export function buildIngredientCreationPayload(
  basePath: string,
  uid: string,
  sanitized: IngredientInput & { recordedDate: string },
  now: number
): { ops: LedgerBatchOp[]; localIngredient: Ingredient; localHistory: IngredientPriceHistoryEntry } {
  const ingRef = doc(collection(db, basePath, 'ingredients'));
  const { recordedDate, ...ingFields } = sanitized;
  const noteText = ingFields.notes || 'Cadastro inicial';
  const hist = buildIngredientHistoryOp({
    basePath, uid, ingredientId: ingRef.id, ingredientNameSnapshot: ingFields.name,
    unit: ingFields.unit, packageQuantity: ingFields.packageQuantity,
    packagePriceCents: ingFields.packagePriceCents, recordedDate, notes: noteText, now,
  });

  return {
    ops: [
      { kind: 'set', ref: ingRef, data: { ownerId: uid, ...ingFields, createdAt: serverTimestamp(), updatedAt: serverTimestamp() } },
      hist.op,
    ],
    localIngredient: { id: ingRef.id, ownerId: uid, ...ingFields, createdAtMs: now, updatedAtMs: now },
    localHistory: hist.localHistory,
  };
}

/** Aplica atualizações de produtos/kits recalculados nos mapas locais e dispara emitters. */
export function applyIngredientRecalcToCtx(
  ctx: LedgerSessionCtx,
  recalc: ReturnType<typeof recalculateRecipeProductsAndKits>
): void {
  for (const prod of recalc.updatedProductsLocal) ctx.maps.products.set(prod.id, prod);
  applyKitCascadeToMaps(ctx.maps, recalc.kitCascade);
  if (recalc.updatedProductsLocal.length > 0 || recalc.kitCascade.updatedKitProducts.length > 0) {
    ctx.emitters.products();
  }
  if (recalc.kitCascade.updatedKitItems.length > 0) ctx.emitters.kitItems();
}
