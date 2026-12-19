/**
 * Serviço de inicialização de catálogos padrão (categorias, unidades e formas de pagamento).
 */
import { handleFirestoreError, OperationType } from '@/src/services/firebase';
import { commitChunkedOps } from '@/src/services/firestoreMappers';
import type { LedgerSessionCtx } from '@/src/services/ledger/ledgerTypes';
import { buildMissingCatalogOps } from '@/src/services/ledger/seed/catalogSeedOpsBuilder';
import {
  collectCandidateCategoryNames,
  collectCandidateUnits,
} from '@/src/utils/seed/catalogCandidateCollectors';

/** Semeia categorias, unidades e formas de pagamento padrão faltantes para a empresa. */
export async function initializeDefaultCatalogsRecords(ctx: LedgerSessionCtx): Promise<{
  addedCategories: number;
  addedUnits: number;
  addedPaymentMethods: number;
}> {
  const basePath = `workspaces/${ctx.workspaceId}`;
  const { ops, newCategories, newUnits, newMethods } = buildMissingCatalogOps({
    basePath,
    uid: ctx.uid,
    existingCatNames: new Set(
      Array.from(ctx.maps.categories.values()).map((c) => c.name.trim().toLowerCase())
    ),
    existingUnitCodes: new Set(
      Array.from(ctx.maps.customUnits.values()).map((u) => u.code.trim().toLowerCase())
    ),
    existingMethodCodes: new Set(
      Array.from(ctx.maps.paymentMethods.values()).map((m) => m.code.trim().toLowerCase())
    ),
    candidateCategories: collectCandidateCategoryNames(ctx.maps.products.values()),
    candidateUnits: collectCandidateUnits(
      ctx.maps.products.values(),
      ctx.maps.ingredients.values(),
      ctx.maps.recipeItems.values()
    ),
  });

  if (ops.length === 0) {
    return { addedCategories: 0, addedUnits: 0, addedPaymentMethods: 0 };
  }

  try {
    await commitChunkedOps(ops);
    for (const c of newCategories) ctx.maps.categories.set(c.id, c);
    for (const u of newUnits) ctx.maps.customUnits.set(u.id, u);
    for (const m of newMethods) ctx.maps.paymentMethods.set(m.id, m);
    if (newCategories.length > 0) ctx.emitters.categories();
    if (newUnits.length > 0) ctx.emitters.customUnits();
    if (newMethods.length > 0) ctx.emitters.paymentMethods();
    return {
      addedCategories: newCategories.length,
      addedUnits: newUnits.length,
      addedPaymentMethods: newMethods.length,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${basePath}/catalogs`);
  }
}
