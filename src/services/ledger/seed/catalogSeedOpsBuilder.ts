/**
 * Construtor de operações em lote para semeadura dos catálogos padrão faltantes no Firestore.
 */
import { collection, doc, serverTimestamp } from 'firebase/firestore';
import { db } from '@/src/services/firebase';
import type { LedgerBatchOp } from '@/src/services/firestoreMappers';
import type { CustomUnit, ProductCategory, WorkspacePaymentMethod } from '@/src/types/ledger';
import { BLUEPRINT_LIMITS, DEFAULT_PAYMENT_METHODS } from '@/src/utils/ledger';

interface BuildMissingCatalogOpsParams {
  basePath: string;
  uid: string;
  existingCatNames: Set<string>;
  existingUnitCodes: Set<string>;
  existingMethodCodes: Set<string>;
  candidateCategories: Set<string>;
  candidateUnits: Map<string, { code: string; label: string }>;
  now?: number;
}

/** Gera operações de escrita e espelhos locais para categorias, unidades e formas faltantes. */
export function buildMissingCatalogOps({
  basePath,
  uid,
  existingCatNames,
  existingUnitCodes,
  existingMethodCodes,
  candidateCategories,
  candidateUnits,
  now = Date.now(),
}: BuildMissingCatalogOpsParams) {
  const ops: LedgerBatchOp[] = [];
  const newCategories: ProductCategory[] = [];
  const newUnits: CustomUnit[] = [];
  const newMethods: WorkspacePaymentMethod[] = [];
  const ts = serverTimestamp();

  for (const name of candidateCategories) {
    const cleanName = name.trim().slice(0, BLUEPRINT_LIMITS.PRODUCT_CATEGORY_MAX);
    if (!cleanName || existingCatNames.has(cleanName.toLowerCase())) continue;
    existingCatNames.add(cleanName.toLowerCase());
    const ref = doc(collection(db, basePath, 'categories'));
    ops.push({ kind: 'set', ref, data: { ownerId: uid, name: cleanName, createdAt: ts, updatedAt: ts } });
    newCategories.push({ id: ref.id, ownerId: uid, name: cleanName, createdAtMs: now, updatedAtMs: now });
  }

  for (const [key, unitCandidate] of candidateUnits.entries()) {
    if (existingUnitCodes.has(key)) continue;
    existingUnitCodes.add(key);
    const ref = doc(collection(db, basePath, 'customUnits'));
    ops.push({
      kind: 'set',
      ref,
      data: { ownerId: uid, code: unitCandidate.code, label: unitCandidate.label, createdAt: ts, updatedAt: ts },
    });
    newUnits.push({
      id: ref.id, ownerId: uid, code: unitCandidate.code, label: unitCandidate.label, createdAtMs: now, updatedAtMs: now,
    });
  }

  for (const defMethod of DEFAULT_PAYMENT_METHODS) {
    if (existingMethodCodes.has(defMethod.code.toLowerCase())) continue;
    existingMethodCodes.add(defMethod.code.toLowerCase());
    const ref = doc(collection(db, basePath, 'paymentMethods'));
    ops.push({
      kind: 'set',
      ref,
      data: { ownerId: uid, code: defMethod.code, label: defMethod.label, active: defMethod.active, createdAt: ts, updatedAt: ts },
    });
    newMethods.push({
      id: ref.id, ownerId: uid, code: defMethod.code, label: defMethod.label, active: defMethod.active, createdAtMs: now, updatedAtMs: now,
    });
  }

  return { ops, newCategories, newUnits, newMethods };
}
