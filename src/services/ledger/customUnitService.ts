/**
 * Serviço de persistência para unidades de medida personalizadas e propagação de siglas/conversões.
 */
import { collection, deleteDoc, deleteField, doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '@/src/services/firebase';
import { commitChunkedOps, type LedgerBatchOp } from '@/src/services/firestoreMappers';
import {
  applyKitCascadeToMaps,
  collectAffectedKitUpdates,
  type KitCascadeResult,
} from '@/src/services/ledger/kitCostCascade';
import type { LedgerMaps, LedgerSessionCtx } from '@/src/services/ledger/ledgerTypes';
import type {
  CustomUnit,
  CustomUnitInput,
  Ingredient,
  KitItem,
  Product,
  RecipeItem,
} from '@/src/types/ledger';
import { computeRecipeCostSummary, validateCustomUnitInput } from '@/src/utils/ledger';

function collectUnitCodeRenameOps(opts: {
  maps: LedgerMaps;
  basePath: string;
  unitId: string;
  oldCodeLower: string;
  newCode: string;
  now: number;
  nextCustomUnitsMap: Map<string, CustomUnit>;
  nextProductsMap: Map<string, Product>;
}): {
  ops: LedgerBatchOp[];
  updatedCustomUnitsLocal: CustomUnit[];
  updatedProductsMap: Map<string, Product>;
  updatedIngredientsLocal: Ingredient[];
  updatedRecipesMap: Map<string, RecipeItem>;
  updatedKitItemsMap: Map<string, KitItem>;
} {
  const ops: LedgerBatchOp[] = [];
  const updatedCustomUnitsLocal: CustomUnit[] = [];
  const updatedProductsMap = new Map<string, Product>();
  const updatedIngredientsLocal: Ingredient[] = [];
  const updatedRecipesMap = new Map<string, RecipeItem>();
  const updatedKitItemsMap = new Map<string, KitItem>();

  for (const cu of opts.maps.customUnits.values()) {
    if (
      cu.id !== opts.unitId &&
      typeof cu.conversionQuantity === 'number' &&
      cu.conversionQuantity > 0 &&
      cu.conversionBaseUnit &&
      cu.conversionBaseUnit.trim().toLowerCase() === opts.oldCodeLower
    ) {
      ops.push({
        kind: 'update',
        ref: doc(db, opts.basePath, 'customUnits', cu.id),
        data: {
          code: cu.code,
          label: cu.label,
          conversionQuantity: cu.conversionQuantity,
          conversionBaseUnit: opts.newCode,
          updatedAt: serverTimestamp(),
        },
      });
      const nextChildUnit: CustomUnit = { ...cu, conversionBaseUnit: opts.newCode, updatedAtMs: opts.now };
      updatedCustomUnitsLocal.push(nextChildUnit);
      opts.nextCustomUnitsMap.set(cu.id, nextChildUnit);
    }
  }

  for (const prod of opts.maps.products.values()) {
    if (prod.unit.trim().toLowerCase() === opts.oldCodeLower) {
      const nextProd: Product = { ...prod, unit: opts.newCode, updatedAtMs: opts.now };
      ops.push({
        kind: 'update',
        ref: doc(db, opts.basePath, 'products', prod.id),
        data: { unit: opts.newCode, updatedAt: serverTimestamp() },
      });
      opts.nextProductsMap.set(prod.id, nextProd);
      updatedProductsMap.set(prod.id, nextProd);
    }
  }

  for (const ing of opts.maps.ingredients.values()) {
    if (ing.unit.trim().toLowerCase() === opts.oldCodeLower) {
      ops.push({
        kind: 'update',
        ref: doc(db, opts.basePath, 'ingredients', ing.id),
        data: {
          name: ing.name,
          unit: opts.newCode,
          packageQuantity: ing.packageQuantity,
          packagePriceCents: ing.packagePriceCents,
          notes: ing.notes,
          updatedAt: serverTimestamp(),
        },
      });
      updatedIngredientsLocal.push({ ...ing, unit: opts.newCode, updatedAtMs: opts.now });
    }
  }

  for (const rec of opts.maps.recipeItems.values()) {
    if (rec.unit.trim().toLowerCase() === opts.oldCodeLower) {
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
  }

  for (const ki of opts.maps.kitItems.values()) {
    if (ki.componentUnitSnapshot.trim().toLowerCase() === opts.oldCodeLower) {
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
  }

  return {
    ops,
    updatedCustomUnitsLocal,
    updatedProductsMap,
    updatedIngredientsLocal,
    updatedRecipesMap,
    updatedKitItemsMap,
  };
}

/** Cria uma unidade de medida personalizada na empresa. */
export async function createCustomUnitRecord(
  ctx: LedgerSessionCtx,
  input: CustomUnitInput
): Promise<CustomUnit> {
  const check = validateCustomUnitInput(input, Array.from(ctx.maps.customUnits.values()));
  if (!check.valid) throw new Error(check.errors[0]);

  const basePath = `workspaces/${ctx.workspaceId}`;
  const ref = doc(collection(db, basePath, 'customUnits'));
  try {
    const docPayload: Record<string, unknown> = {
      ownerId: ctx.uid,
      code: check.sanitized.code,
      label: check.sanitized.label,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (typeof check.sanitized.conversionQuantity === 'number' && check.sanitized.conversionBaseUnit) {
      docPayload.conversionQuantity = check.sanitized.conversionQuantity;
      docPayload.conversionBaseUnit = check.sanitized.conversionBaseUnit;
    }
    await setDoc(ref, docPayload);
    const now = Date.now();
    const created: CustomUnit = {
      id: ref.id,
      ownerId: ctx.uid,
      code: check.sanitized.code,
      label: check.sanitized.label,
      createdAtMs: now,
      updatedAtMs: now,
    };
    if (typeof check.sanitized.conversionQuantity === 'number' && check.sanitized.conversionBaseUnit) {
      created.conversionQuantity = check.sanitized.conversionQuantity;
      created.conversionBaseUnit = check.sanitized.conversionBaseUnit;
    }
    ctx.maps.customUnits.set(ref.id, created);
    ctx.emitters.customUnits();
    return created;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${basePath}/customUnits/${ref.id}`);
  }
}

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

  const unitUpdateData: Record<string, unknown> = {
    code: newCode,
    label: check.sanitized.label,
    updatedAt: serverTimestamp(),
  };
  if (typeof check.sanitized.conversionQuantity === 'number' && check.sanitized.conversionBaseUnit) {
    unitUpdateData.conversionQuantity = check.sanitized.conversionQuantity;
    unitUpdateData.conversionBaseUnit = check.sanitized.conversionBaseUnit;
  } else {
    unitUpdateData.conversionQuantity = deleteField();
    unitUpdateData.conversionBaseUnit = deleteField();
  }

  const ops: LedgerBatchOp[] = [
    { kind: 'update', ref: doc(db, basePath, 'customUnits', unitId), data: unitUpdateData },
  ];

  const updatedMainUnit: CustomUnit = {
    ...existing,
    code: newCode,
    label: check.sanitized.label,
    updatedAtMs: now,
  };
  if (typeof check.sanitized.conversionQuantity === 'number' && check.sanitized.conversionBaseUnit) {
    updatedMainUnit.conversionQuantity = check.sanitized.conversionQuantity;
    updatedMainUnit.conversionBaseUnit = check.sanitized.conversionBaseUnit;
  } else {
    delete updatedMainUnit.conversionQuantity;
    delete updatedMainUnit.conversionBaseUnit;
  }

  const nextCustomUnitsMap = new Map(ctx.maps.customUnits);
  nextCustomUnitsMap.set(unitId, updatedMainUnit);
  const nextProductsMap = new Map(ctx.maps.products);

  const renameResult = codeChanged
    ? collectUnitCodeRenameOps({
        maps: ctx.maps,
        basePath,
        unitId,
        oldCodeLower,
        newCode,
        now,
        nextCustomUnitsMap,
        nextProductsMap,
      })
    : {
        ops: [],
        updatedCustomUnitsLocal: [],
        updatedProductsMap: new Map<string, Product>(),
        updatedIngredientsLocal: [],
        updatedRecipesMap: new Map<string, RecipeItem>(),
        updatedKitItemsMap: new Map<string, KitItem>(),
      };
  ops.push(...renameResult.ops);

  let kitCascade: KitCascadeResult = { ops: [], updatedKitProducts: [], updatedKitItems: [] };
  if (conversionChanged || codeChanged) {
    const nextCustomUnitsList = Array.from(nextCustomUnitsMap.values());
    const nextRecipeItemsList = Array.from(ctx.maps.recipeItems.values()).map(
      (rec) => renameResult.updatedRecipesMap.get(rec.id) ?? rec
    );
    const nextKitItemsList = Array.from(ctx.maps.kitItems.values()).map(
      (ki) => renameResult.updatedKitItemsMap.get(ki.id) ?? ki
    );
    const nextIngredientsMap = new Map(ctx.maps.ingredients);
    for (const ing of renameResult.updatedIngredientsLocal) nextIngredientsMap.set(ing.id, ing);

    const recipeLinesByProductId = new Map<string, RecipeItem[]>();
    for (const rec of nextRecipeItemsList) {
      const list = recipeLinesByProductId.get(rec.productId);
      if (list) list.push(rec);
      else recipeLinesByProductId.set(rec.productId, [rec]);
    }

    const changedNonKitProductIds = new Set<string>(renameResult.updatedProductsMap.keys());
    const initialKitsToRecalc = new Set<string>();

    for (const prod of nextProductsMap.values()) {
      if (prod.isKit) {
        if (conversionChanged) initialKitsToRecalc.add(prod.id);
        continue;
      }
      const prodRecipes = recipeLinesByProductId.get(prod.id);
      if (!prodRecipes || prodRecipes.length === 0) continue;

      const summary = computeRecipeCostSummary(
        prodRecipes,
        nextIngredientsMap,
        prod.recipeYield ?? 1,
        nextCustomUnitsList
      );
      if (
        !summary.hasIncompatibleUnits &&
        summary.missingIngredientsCount === 0 &&
        summary.unitCostCents !== prod.costPriceCents
      ) {
        const productUpdateData: Record<string, unknown> = {
          costPriceCents: summary.unitCostCents,
          updatedAt: serverTimestamp(),
        };
        if (renameResult.updatedProductsMap.has(prod.id)) {
          productUpdateData.unit = newCode;
        }
        ops.push({
          kind: 'update',
          ref: doc(db, basePath, 'products', prod.id),
          data: productUpdateData,
        });
        const nextProd: Product = { ...prod, costPriceCents: summary.unitCostCents, updatedAtMs: now };
        nextProductsMap.set(prod.id, nextProd);
        renameResult.updatedProductsMap.set(prod.id, nextProd);
        changedNonKitProductIds.add(prod.id);
      }
    }

    kitCascade = collectAffectedKitUpdates(
      ctx.maps,
      nextProductsMap,
      changedNonKitProductIds,
      basePath,
      now,
      nextKitItemsList,
      nextRecipeItemsList,
      nextIngredientsMap,
      initialKitsToRecalc,
      nextCustomUnitsList
    );
    ops.push(...kitCascade.ops);
  }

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

  try {
    await commitChunkedOps(finalOps);
    ctx.maps.customUnits.set(unitId, updatedMainUnit);
    for (const cu of renameResult.updatedCustomUnitsLocal) ctx.maps.customUnits.set(cu.id, cu);
    for (const p of renameResult.updatedProductsMap.values()) ctx.maps.products.set(p.id, p);
    applyKitCascadeToMaps(ctx.maps, kitCascade);
    for (const i of renameResult.updatedIngredientsLocal) ctx.maps.ingredients.set(i.id, i);
    for (const r of renameResult.updatedRecipesMap.values()) ctx.maps.recipeItems.set(r.id, r);
    for (const k of renameResult.updatedKitItemsMap.values()) ctx.maps.kitItems.set(k.id, k);

    ctx.emitters.customUnits();
    if (renameResult.updatedProductsMap.size > 0 || kitCascade.updatedKitProducts.length > 0) {
      ctx.emitters.products();
    }
    if (renameResult.updatedIngredientsLocal.length > 0) ctx.emitters.ingredients();
    if (renameResult.updatedRecipesMap.size > 0) ctx.emitters.recipeItems();
    if (renameResult.updatedKitItemsMap.size > 0 || kitCascade.updatedKitItems.length > 0) {
      ctx.emitters.kitItems();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${basePath}/customUnits/${unitId}`);
  }
}

/** Exclui uma unidade personalizada caso não esteja em uso em produtos, insumos, receitas ou conversões. */
export async function deleteCustomUnitRecord(
  ctx: LedgerSessionCtx,
  unitId: string
): Promise<void> {
  const existing = ctx.maps.customUnits.get(unitId);
  if (!existing) return;

  const codeLower = existing.code.trim().toLowerCase();
  const usedInProducts = Array.from(ctx.maps.products.values()).filter(
    (p) => p.unit.trim().toLowerCase() === codeLower
  ).length;
  const usedInIngredients = Array.from(ctx.maps.ingredients.values()).filter(
    (i) => i.unit.trim().toLowerCase() === codeLower
  ).length;
  const usedInRecipes = Array.from(ctx.maps.recipeItems.values()).filter(
    (r) => r.unit.trim().toLowerCase() === codeLower
  ).length;
  const usedInConversions = Array.from(ctx.maps.customUnits.values()).filter(
    (cu) =>
      cu.id !== unitId &&
      cu.conversionBaseUnit &&
      cu.conversionBaseUnit.trim().toLowerCase() === codeLower
  ).length;
  const totalUses = usedInProducts + usedInIngredients + usedInRecipes + usedInConversions;
  if (totalUses > 0) {
    throw new Error(
      `A unidade "${existing.code}" está em uso em ${totalUses} registro(s) ou conversão(ões). Altere esses itens antes de excluir.`
    );
  }

  const basePath = `workspaces/${ctx.workspaceId}`;
  try {
    await deleteDoc(doc(db, basePath, 'customUnits', unitId));
    ctx.maps.customUnits.delete(unitId);
    ctx.emitters.customUnits();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${basePath}/customUnits/${unitId}`);
  }
}
