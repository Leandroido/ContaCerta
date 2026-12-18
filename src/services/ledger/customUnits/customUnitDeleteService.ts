/**
 * Exclusão segura de unidades de medida personalizadas com verificação de vínculos.
 */
import { deleteDoc, doc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '@/src/services/firebase';
import type { LedgerSessionCtx } from '@/src/services/ledger/ledgerTypes';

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
      Boolean(cu.conversionBaseUnit) &&
      cu.conversionBaseUnit!.trim().toLowerCase() === codeLower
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
