/**
 * Criação de unidades de medida personalizadas no Firestore.
 */
import { collection, doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '@/src/services/firebase';
import type { LedgerSessionCtx } from '@/src/services/ledger/ledgerTypes';
import type { CustomUnit, CustomUnitInput } from '@/src/types/ledger';
import { validateCustomUnitInput } from '@/src/utils/ledger';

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
    const hasConversion =
      typeof check.sanitized.conversionQuantity === 'number' &&
      Boolean(check.sanitized.conversionBaseUnit);

    const docPayload: Record<string, unknown> = {
      ownerId: ctx.uid,
      code: check.sanitized.code,
      label: check.sanitized.label,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (hasConversion) {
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
    if (hasConversion) {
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
