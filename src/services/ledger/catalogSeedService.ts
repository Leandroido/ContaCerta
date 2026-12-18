/**
 * Serviço de inicialização de catálogos padrão (categorias, unidades e formas de pagamento).
 */
import { collection, doc, serverTimestamp } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '@/src/services/firebase';
import { commitChunkedOps, type LedgerBatchOp } from '@/src/services/firestoreMappers';
import type { LedgerSessionCtx } from '@/src/services/ledger/ledgerTypes';
import type { CustomUnit, ProductCategory, WorkspacePaymentMethod } from '@/src/types/ledger';
import {
  BLUEPRINT_LIMITS,
  DEFAULT_BASIC_UNITS,
  DEFAULT_CATEGORY_NAMES,
  DEFAULT_PAYMENT_METHODS,
  isValidMeasureUnit,
  normalizeCustomUnitCode,
} from '@/src/utils/ledger';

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
      candidateUnits.set(key, { code, label: basicLabelByCode.get(key) ?? code });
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
