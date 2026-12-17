/**
 * Serviço de persistência para catálogos configuráveis da empresa (unidades, categorias e formas de pagamento).
 */
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '@/src/services/firebase';
import { commitChunkedOps, type LedgerBatchOp } from '@/src/services/firestoreMappers';
import type { LedgerSessionCtx } from '@/src/services/ledger/ledgerSyncService';
import { collectAffectedKitUpdates } from '@/src/services/ledger/productRecipeService';
import type {
  CustomUnit,
  CustomUnitInput,
  Ingredient,
  KitItem,
  Product,
  ProductCategory,
  ProductCategoryInput,
  RecipeItem,
  WorkspacePaymentMethod,
  WorkspacePaymentMethodInput,
} from '@/src/types/ledger';
import {
  BLUEPRINT_LIMITS,
  computeRecipeCostSummary,
  DEFAULT_BASIC_UNITS,
  DEFAULT_CATEGORY_NAMES,
  DEFAULT_PAYMENT_METHODS,
  isValidMeasureUnit,
  normalizeCustomUnitCode,
  validateCategoryInput,
  validateCustomUnitInput,
  validatePaymentMethodInput,
} from '@/src/utils/ledger';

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
    {
      kind: 'update',
      ref: doc(db, basePath, 'customUnits', unitId),
      data: unitUpdateData,
    },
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

  const updatedCustomUnitsLocal: CustomUnit[] = [];
  const updatedProductsMap = new Map<string, Product>();
  const updatedIngredientsLocal: Ingredient[] = [];
  const updatedRecipesMap = new Map<string, RecipeItem>();
  const updatedKitItemsMap = new Map<string, KitItem>();
  const nextProductsMap = new Map(ctx.maps.products);

  if (codeChanged) {
    for (const cu of ctx.maps.customUnits.values()) {
      if (
        cu.id !== unitId &&
        typeof cu.conversionQuantity === 'number' &&
        cu.conversionQuantity > 0 &&
        cu.conversionBaseUnit &&
        cu.conversionBaseUnit.trim().toLowerCase() === oldCodeLower
      ) {
        ops.push({
          kind: 'update',
          ref: doc(db, basePath, 'customUnits', cu.id),
          data: {
            code: cu.code,
            label: cu.label,
            conversionQuantity: cu.conversionQuantity,
            conversionBaseUnit: newCode,
            updatedAt: serverTimestamp(),
          },
        });
        const nextChildUnit: CustomUnit = { ...cu, conversionBaseUnit: newCode, updatedAtMs: now };
        updatedCustomUnitsLocal.push(nextChildUnit);
        nextCustomUnitsMap.set(cu.id, nextChildUnit);
      }
    }
    for (const prod of ctx.maps.products.values()) {
      if (prod.unit.trim().toLowerCase() === oldCodeLower) {
        const nextProd: Product = { ...prod, unit: newCode, updatedAtMs: now };
        ops.push({
          kind: 'update',
          ref: doc(db, basePath, 'products', prod.id),
          data: { unit: newCode, updatedAt: serverTimestamp() },
        });
        nextProductsMap.set(prod.id, nextProd);
        updatedProductsMap.set(prod.id, nextProd);
      }
    }
    for (const ing of ctx.maps.ingredients.values()) {
      if (ing.unit.trim().toLowerCase() === oldCodeLower) {
        ops.push({
          kind: 'update',
          ref: doc(db, basePath, 'ingredients', ing.id),
          data: {
            name: ing.name,
            unit: newCode,
            packageQuantity: ing.packageQuantity,
            packagePriceCents: ing.packagePriceCents,
            notes: ing.notes,
            updatedAt: serverTimestamp(),
          },
        });
        updatedIngredientsLocal.push({ ...ing, unit: newCode, updatedAtMs: now });
      }
    }
    for (const rec of ctx.maps.recipeItems.values()) {
      if (rec.unit.trim().toLowerCase() === oldCodeLower) {
        const nextRec: RecipeItem = { ...rec, unit: newCode, updatedAtMs: now };
        ops.push({
          kind: 'update',
          ref: doc(db, basePath, 'recipeItems', rec.id),
          data: {
            ingredientId: rec.ingredientId,
            ingredientNameSnapshot: rec.ingredientNameSnapshot,
            quantity: rec.quantity,
            unit: newCode,
            updatedAt: serverTimestamp(),
          },
        });
        updatedRecipesMap.set(rec.id, nextRec);
      }
    }
    for (const ki of ctx.maps.kitItems.values()) {
      if (ki.componentUnitSnapshot.trim().toLowerCase() === oldCodeLower) {
        const nextKi: KitItem = { ...ki, componentUnitSnapshot: newCode, updatedAtMs: now };
        ops.push({
          kind: 'update',
          ref: doc(db, basePath, 'kitItems', ki.id),
          data: {
            componentProductId: ki.componentProductId,
            componentProductNameSnapshot: ki.componentProductNameSnapshot,
            componentUnitSnapshot: newCode,
            quantity: ki.quantity,
            updatedAt: serverTimestamp(),
          },
        });
        updatedKitItemsMap.set(ki.id, nextKi);
      }
    }
  }

  let kitCascade: ReturnType<typeof collectAffectedKitUpdates> = {
    ops: [],
    updatedKitProducts: [],
    updatedKitItems: [],
  };

  if (conversionChanged || codeChanged) {
    const nextCustomUnitsList = Array.from(nextCustomUnitsMap.values());
    const nextRecipeItemsList = Array.from(ctx.maps.recipeItems.values()).map(
      (rec) => updatedRecipesMap.get(rec.id) ?? rec
    );
    const nextKitItemsList = Array.from(ctx.maps.kitItems.values()).map(
      (ki) => updatedKitItemsMap.get(ki.id) ?? ki
    );
    const nextIngredientsMap = new Map(ctx.maps.ingredients);
    for (const ing of updatedIngredientsLocal) {
      nextIngredientsMap.set(ing.id, ing);
    }

    const recipeLinesByProductId = new Map<string, RecipeItem[]>();
    for (const rec of nextRecipeItemsList) {
      const list = recipeLinesByProductId.get(rec.productId);
      if (list) list.push(rec);
      else recipeLinesByProductId.set(rec.productId, [rec]);
    }

    const changedNonKitProductIds = new Set<string>(updatedProductsMap.keys());
    const initialKitsToRecalc = new Set<string>();

    for (const prod of nextProductsMap.values()) {
      if (prod.isKit) {
        if (conversionChanged) {
          initialKitsToRecalc.add(prod.id);
        }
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
        if (updatedProductsMap.has(prod.id)) {
          productUpdateData.unit = newCode;
        }
        ops.push({
          kind: 'update',
          ref: doc(db, basePath, 'products', prod.id),
          data: productUpdateData,
        });
        const nextProd: Product = {
          ...prod,
          costPriceCents: summary.unitCostCents,
          updatedAtMs: now,
        };
        nextProductsMap.set(prod.id, nextProd);
        updatedProductsMap.set(prod.id, nextProd);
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
    for (const cu of updatedCustomUnitsLocal) ctx.maps.customUnits.set(cu.id, cu);
    for (const p of updatedProductsMap.values()) ctx.maps.products.set(p.id, p);
    for (const kp of kitCascade.updatedKitProducts) ctx.maps.products.set(kp.id, kp);
    for (const i of updatedIngredientsLocal) ctx.maps.ingredients.set(i.id, i);
    for (const r of updatedRecipesMap.values()) ctx.maps.recipeItems.set(r.id, r);
    for (const k of updatedKitItemsMap.values()) ctx.maps.kitItems.set(k.id, k);
    for (const ki of kitCascade.updatedKitItems) ctx.maps.kitItems.set(ki.id, ki);
    ctx.emitters.customUnits();
    if (updatedProductsMap.size > 0 || kitCascade.updatedKitProducts.length > 0) ctx.emitters.products();
    if (updatedIngredientsLocal.length > 0) ctx.emitters.ingredients();
    if (updatedRecipesMap.size > 0) ctx.emitters.recipeItems();
    if (updatedKitItemsMap.size > 0 || kitCascade.updatedKitItems.length > 0) ctx.emitters.kitItems();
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
  if (usedInProducts > 0 || usedInIngredients > 0 || usedInRecipes > 0 || usedInConversions > 0) {
    throw new Error(
      `A unidade "${existing.code}" está em uso em ${usedInProducts + usedInIngredients + usedInRecipes + usedInConversions} registro(s) ou conversão(ões). Altere esses itens antes de excluir.`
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

/** Cria uma nova categoria de produtos. */
export async function createCategoryRecord(
  ctx: LedgerSessionCtx,
  input: ProductCategoryInput
): Promise<ProductCategory> {
  const check = validateCategoryInput(input, Array.from(ctx.maps.categories.values()));
  if (!check.valid) throw new Error(check.errors[0]);

  const basePath = `workspaces/${ctx.workspaceId}`;
  const ref = doc(collection(db, basePath, 'categories'));
  try {
    await setDoc(ref, {
      ownerId: ctx.uid,
      name: check.sanitized.name,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const now = Date.now();
    const created: ProductCategory = {
      id: ref.id,
      ownerId: ctx.uid,
      name: check.sanitized.name,
      createdAtMs: now,
      updatedAtMs: now,
    };
    ctx.maps.categories.set(ref.id, created);
    ctx.emitters.categories();
    return created;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${basePath}/categories/${ref.id}`);
  }
}

/** Atualiza o nome de uma categoria e sincroniza os produtos vinculados. */
export async function updateCategoryRecord(
  ctx: LedgerSessionCtx,
  categoryId: string,
  input: ProductCategoryInput
): Promise<void> {
  const existing = ctx.maps.categories.get(categoryId);
  if (!existing) throw new Error('Categoria não encontrada.');

  const check = validateCategoryInput(input, Array.from(ctx.maps.categories.values()), categoryId);
  if (!check.valid) throw new Error(check.errors[0]);

  const basePath = `workspaces/${ctx.workspaceId}`;
  const oldNameLower = existing.name.trim().toLowerCase();
  const nextName = check.sanitized.name;
  const now = Date.now();

  const ops: LedgerBatchOp[] = [
    {
      kind: 'update',
      ref: doc(db, basePath, 'categories', categoryId),
      data: {
        name: nextName,
        updatedAt: serverTimestamp(),
      },
    },
  ];

  const updatedProductsLocal: Product[] = [];
  if (existing.name !== nextName) {
    for (const prod of ctx.maps.products.values()) {
      if (prod.category.trim().toLowerCase() === oldNameLower) {
        ops.push({
          kind: 'update',
          ref: doc(db, basePath, 'products', prod.id),
          data: {
            category: nextName,
            updatedAt: serverTimestamp(),
          },
        });
        updatedProductsLocal.push({
          ...prod,
          category: nextName,
          updatedAtMs: now,
        });
      }
    }
  }

  try {
    await commitChunkedOps(ops);
    ctx.maps.categories.set(categoryId, {
      ...existing,
      name: nextName,
      updatedAtMs: now,
    });
    for (const prod of updatedProductsLocal) {
      ctx.maps.products.set(prod.id, prod);
    }
    ctx.emitters.categories();
    if (updatedProductsLocal.length > 0) ctx.emitters.products();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${basePath}/categories/${categoryId}`);
  }
}

/** Exclui uma categoria caso não haja produtos vinculados a ela. */
export async function deleteCategoryRecord(
  ctx: LedgerSessionCtx,
  categoryId: string
): Promise<void> {
  const existing = ctx.maps.categories.get(categoryId);
  if (!existing) return;

  const nameLower = existing.name.trim().toLowerCase();
  const usedCount = Array.from(ctx.maps.products.values()).filter(
    (p) => p.category.trim().toLowerCase() === nameLower
  ).length;
  if (usedCount > 0) {
    throw new Error(
      `Há ${usedCount} produto(s) vinculado(s) à categoria "${existing.name}". Renomeie ou mova esses produtos antes de excluir.`
    );
  }

  const basePath = `workspaces/${ctx.workspaceId}`;
  try {
    await deleteDoc(doc(db, basePath, 'categories', categoryId));
    ctx.maps.categories.delete(categoryId);
    ctx.emitters.categories();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${basePath}/categories/${categoryId}`);
  }
}

/** Cria uma nova forma de pagamento da empresa. */
export async function createPaymentMethodRecord(
  ctx: LedgerSessionCtx,
  input: WorkspacePaymentMethodInput
): Promise<WorkspacePaymentMethod> {
  const check = validatePaymentMethodInput(input, Array.from(ctx.maps.paymentMethods.values()));
  if (!check.valid) throw new Error(check.errors[0]);

  const basePath = `workspaces/${ctx.workspaceId}`;
  const ref = doc(collection(db, basePath, 'paymentMethods'));
  try {
    await setDoc(ref, {
      ownerId: ctx.uid,
      code: check.sanitized.code,
      label: check.sanitized.label,
      active: check.sanitized.active,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const now = Date.now();
    const created: WorkspacePaymentMethod = {
      id: ref.id,
      ownerId: ctx.uid,
      code: check.sanitized.code,
      label: check.sanitized.label,
      active: check.sanitized.active,
      createdAtMs: now,
      updatedAtMs: now,
    };
    ctx.maps.paymentMethods.set(ref.id, created);
    ctx.emitters.paymentMethods();
    return created;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${basePath}/paymentMethods/${ref.id}`);
  }
}

/** Atualiza uma forma de pagamento preservando integridade histórica de código. */
export async function updatePaymentMethodRecord(
  ctx: LedgerSessionCtx,
  methodId: string,
  input: WorkspacePaymentMethodInput
): Promise<void> {
  const existing = ctx.maps.paymentMethods.get(methodId);
  if (!existing) throw new Error('Forma de pagamento não encontrada.');

  const check = validatePaymentMethodInput(
    input,
    Array.from(ctx.maps.paymentMethods.values()),
    methodId
  );
  if (!check.valid) throw new Error(check.errors[0]);

  if (existing.code !== check.sanitized.code) {
    const hasHistoricalPayments = Array.from(ctx.maps.payments.values()).some(
      (p) => p.method === existing.code
    );
    if (hasHistoricalPayments) {
      throw new Error(
        'O código desta forma de pagamento não pode ser alterado porque já existem pagamentos registrados com ele; edite apenas o nome de exibição.'
      );
    }
  }

  const basePath = `workspaces/${ctx.workspaceId}`;
  try {
    await updateDoc(doc(db, basePath, 'paymentMethods', methodId), {
      code: check.sanitized.code,
      label: check.sanitized.label,
      active: check.sanitized.active,
      updatedAt: serverTimestamp(),
    });
    ctx.maps.paymentMethods.set(methodId, {
      ...existing,
      code: check.sanitized.code,
      label: check.sanitized.label,
      active: check.sanitized.active,
      updatedAtMs: Date.now(),
    });
    ctx.emitters.paymentMethods();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${basePath}/paymentMethods/${methodId}`);
  }
}

/** Remove uma forma de pagamento da empresa. */
export async function deletePaymentMethodRecord(
  ctx: LedgerSessionCtx,
  methodId: string
): Promise<void> {
  const existing = ctx.maps.paymentMethods.get(methodId);
  if (!existing) return;

  const basePath = `workspaces/${ctx.workspaceId}`;
  try {
    await deleteDoc(doc(db, basePath, 'paymentMethods', methodId));
    ctx.maps.paymentMethods.delete(methodId);
    ctx.emitters.paymentMethods();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${basePath}/paymentMethods/${methodId}`);
  }
}

/** Semeia categorias, unidades e formas de pagamento padrão faltantes para a empresa. */
export async function initializeDefaultCatalogsRecords(ctx: LedgerSessionCtx): Promise<{
  addedCategories: number;
  addedUnits: number;
  addedPaymentMethods: number;
}> {
  const basePath = `workspaces/${ctx.workspaceId}`;
  const existingCatNames = new Set(
    Array.from(ctx.maps.categories.values()).map((c) => c.name.trim().toLowerCase())
  );
  const existingUnitCodes = new Set(
    Array.from(ctx.maps.customUnits.values()).map((u) => u.code.trim().toLowerCase())
  );
  const existingMethodCodes = new Set(
    Array.from(ctx.maps.paymentMethods.values()).map((m) => m.code.trim().toLowerCase())
  );

  const candidateCategories = new Set<string>(DEFAULT_CATEGORY_NAMES);
  for (const prod of ctx.maps.products.values()) {
    const cat = prod.category.trim();
    if (cat) candidateCategories.add(cat);
  }

  const basicLabelByCode = new Map<string, string>(
    DEFAULT_BASIC_UNITS.map((u) => [u.code.toLowerCase(), u.label])
  );
  const candidateUnits = new Map<string, { code: string; label: string }>();
  for (const basic of DEFAULT_BASIC_UNITS) {
    candidateUnits.set(basic.code.toLowerCase(), { code: basic.code, label: basic.label });
  }
  const collectUsedUnit = (rawUnit: string) => {
    const code = normalizeCustomUnitCode(rawUnit);
    if (!code || !isValidMeasureUnit(code)) return;
    const key = code.toLowerCase();
    if (!candidateUnits.has(key)) {
      candidateUnits.set(key, {
        code,
        label: basicLabelByCode.get(key) ?? code,
      });
    }
  };
  for (const prod of ctx.maps.products.values()) collectUsedUnit(prod.unit);
  for (const ing of ctx.maps.ingredients.values()) collectUsedUnit(ing.unit);
  for (const rec of ctx.maps.recipeItems.values()) collectUsedUnit(rec.unit);

  const ops: LedgerBatchOp[] = [];
  const newCategoriesLocal: ProductCategory[] = [];
  const newUnitsLocal: CustomUnit[] = [];
  const newMethodsLocal: WorkspacePaymentMethod[] = [];
  const now = Date.now();

  for (const name of candidateCategories) {
    const cleanName = name.trim().slice(0, BLUEPRINT_LIMITS.PRODUCT_CATEGORY_MAX);
    if (!cleanName || existingCatNames.has(cleanName.toLowerCase())) continue;
    existingCatNames.add(cleanName.toLowerCase());
    const ref = doc(collection(db, basePath, 'categories'));
    ops.push({
      kind: 'set',
      ref,
      data: {
        ownerId: ctx.uid,
        name: cleanName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
    });
    newCategoriesLocal.push({
      id: ref.id,
      ownerId: ctx.uid,
      name: cleanName,
      createdAtMs: now,
      updatedAtMs: now,
    });
  }

  for (const [key, unitCandidate] of candidateUnits.entries()) {
    if (existingUnitCodes.has(key)) continue;
    existingUnitCodes.add(key);
    const ref = doc(collection(db, basePath, 'customUnits'));
    ops.push({
      kind: 'set',
      ref,
      data: {
        ownerId: ctx.uid,
        code: unitCandidate.code,
        label: unitCandidate.label,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
    });
    newUnitsLocal.push({
      id: ref.id,
      ownerId: ctx.uid,
      code: unitCandidate.code,
      label: unitCandidate.label,
      createdAtMs: now,
      updatedAtMs: now,
    });
  }

  for (const defMethod of DEFAULT_PAYMENT_METHODS) {
    if (existingMethodCodes.has(defMethod.code.toLowerCase())) continue;
    existingMethodCodes.add(defMethod.code.toLowerCase());
    const ref = doc(collection(db, basePath, 'paymentMethods'));
    ops.push({
      kind: 'set',
      ref,
      data: {
        ownerId: ctx.uid,
        code: defMethod.code,
        label: defMethod.label,
        active: defMethod.active,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
    });
    newMethodsLocal.push({
      id: ref.id,
      ownerId: ctx.uid,
      code: defMethod.code,
      label: defMethod.label,
      active: defMethod.active,
      createdAtMs: now,
      updatedAtMs: now,
    });
  }

  if (ops.length === 0) {
    return { addedCategories: 0, addedUnits: 0, addedPaymentMethods: 0 };
  }

  try {
    await commitChunkedOps(ops);
    for (const c of newCategoriesLocal) ctx.maps.categories.set(c.id, c);
    for (const u of newUnitsLocal) ctx.maps.customUnits.set(u.id, u);
    for (const m of newMethodsLocal) ctx.maps.paymentMethods.set(m.id, m);
    if (newCategoriesLocal.length > 0) ctx.emitters.categories();
    if (newUnitsLocal.length > 0) ctx.emitters.customUnits();
    if (newMethodsLocal.length > 0) ctx.emitters.paymentMethods();
    return {
      addedCategories: newCategoriesLocal.length,
      addedUnits: newUnitsLocal.length,
      addedPaymentMethods: newMethodsLocal.length,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${basePath}/catalogs`);
  }
}
