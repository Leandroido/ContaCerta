/**
 * Atualização de unidades de medida personalizadas e orquestração da propagação em cascata.
 */
import { doc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '@/src/services/firebase';
import { commitChunkedOps, type LedgerBatchOp } from '@/src/services/firestoreMappers';
import type { KitCascadeResult } from '@/src/services/ledger/kitCostCascade';
import type { LedgerSessionCtx } from '@/src/services/ledger/ledgerTypes';
import type { CustomUnit, CustomUnitInput, Ingredient, KitItem, Product, RecipeItem } from '@/src/types/ledger';
import { validateCustomUnitInput } from '@/src/utils/ledger';
import { collectUnitRenameCatalogOps } from '@/src/services/ledger/customUnits/unitRenameCatalogOps';
import { collectUnitRenameRecipeKitOps } from '@/src/services/ledger/customUnits/unitRenameRecipeKitOps';
import {
  dedupeUpdateOps,
  recalculateRecipesAndKitsForUnit,
} from '@/src/services/ledger/customUnits/unitCostRecalculator';
import {
  applyUnitUpdateToMapsAndEmit,
  buildCustomUnitUpdateState,
} from '@/src/services/ledger/customUnits/unitUpdateHelpers';

/** Atualiza uma unidade personalizada e propaga mudanças de sigla ou conversão para receitas e kits. */
export async function updateCustomUnitRecord(
  ctx: LedgerSessionCtx,
  unitId: string,
  input: CustomUnitInput
): Promise<void> {
  const existing = ctx.maps.customUnits.get(unitId);
  if (!existing) throw new Error('Unidade personalizada não encontrada.');

  const check = validateCustomUnitInput(input, Array.from(ctx.maps.customUnits.values()), unitId);
  if (!check.valid) throw new Error(check.errors[0]);

  const basePath = `workspaces/${ctx.workspaceId}`;
  const oldCodeLower = existing.code.trim().toLowerCase();
  const newCode = check.sanitized.code;
  const codeChanged = oldCodeLower !== newCode.trim().toLowerCase();
  const conversionChanged =
    existing.conversionQuantity !== check.sanitized.conversionQuantity ||
    (existing.conversionBaseUnit ?? undefined) !== (check.sanitized.conversionBaseUnit ?? undefined);
  const now = Date.now();

  const { unitUpdateData, updatedMainUnit } = buildCustomUnitUpdateState(existing, check.sanitized, now);
  const ops: LedgerBatchOp[] = [
    { kind: 'update', ref: doc(db, basePath, 'customUnits', unitId), data: unitUpdateData },
  ];

  const nextCustomUnitsMap = new Map(ctx.maps.customUnits);
  nextCustomUnitsMap.set(unitId, updatedMainUnit);
  const nextProductsMap = new Map(ctx.maps.products);

  let updatedCustomUnitsLocal: CustomUnit[] = [];
  let updatedProductsMap = new Map<string, Product>();
  let updatedIngredientsLocal: Ingredient[] = [];
  let updatedRecipesMap = new Map<string, RecipeItem>();
  let updatedKitItemsMap = new Map<string, KitItem>();

  if (codeChanged) {
    const catalog = collectUnitRenameCatalogOps({
      maps: ctx.maps, basePath, unitId, oldCodeLower, newCode, now,
      nextCustomUnitsMap, nextProductsMap,
    });
    const recipeKit = collectUnitRenameRecipeKitOps({
      maps: ctx.maps, basePath, oldCodeLower, newCode, now,
    });
    updatedCustomUnitsLocal = catalog.updatedCustomUnitsLocal;
    updatedProductsMap = catalog.updatedProductsMap;
    updatedIngredientsLocal = catalog.updatedIngredientsLocal;
    updatedRecipesMap = recipeKit.updatedRecipesMap;
    updatedKitItemsMap = recipeKit.updatedKitItemsMap;
    ops.push(...catalog.ops, ...recipeKit.ops);
  }

  let kitCascade: KitCascadeResult = { ops: [], updatedKitProducts: [], updatedKitItems: [] };
  if (conversionChanged || codeChanged) {
    const recalc = recalculateRecipesAndKitsForUnit({
      maps: ctx.maps, basePath, newCode, now, conversionChanged,
      nextCustomUnitsMap, nextProductsMap, updatedProductsMap,
      updatedIngredientsLocal, updatedRecipesMap, updatedKitItemsMap,
    });
    kitCascade = recalc.kitCascade;
    ops.push(...recalc.ops);
  }

  try {
    await commitChunkedOps(dedupeUpdateOps(ops));
    applyUnitUpdateToMapsAndEmit(
      ctx, unitId, updatedMainUnit, updatedCustomUnitsLocal, updatedProductsMap,
      kitCascade, updatedIngredientsLocal, updatedRecipesMap, updatedKitItemsMap
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${basePath}/customUnits/${unitId}`);
  }
}
