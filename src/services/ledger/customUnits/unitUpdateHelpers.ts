/**
 * Utilitários auxiliares de montagem de payload e sincronização local após atualizar unidade.
 */
import { deleteField, serverTimestamp } from 'firebase/firestore';
import { applyKitCascadeToMaps, type KitCascadeResult } from '@/src/services/ledger/kitCostCascade';
import type { LedgerSessionCtx } from '@/src/services/ledger/ledgerTypes';
import type { CustomUnit, Ingredient, KitItem, Product, RecipeItem } from '@/src/types/ledger';

/** Dados sanitizados de uma unidade personalizada para gravação no Firestore. */
export interface SanitizedCustomUnitFields {
  code: string;
  label: string;
  conversionQuantity?: number;
  conversionBaseUnit?: string;
}

/** Constrói o payload de atualização no Firestore e o objeto atualizado em memória. */
export function buildCustomUnitUpdateState(
  existing: CustomUnit,
  sanitized: SanitizedCustomUnitFields,
  now: number
): { unitUpdateData: Record<string, unknown>; updatedMainUnit: CustomUnit } {
  const hasConversion =
    typeof sanitized.conversionQuantity === 'number' && Boolean(sanitized.conversionBaseUnit);

  const unitUpdateData: Record<string, unknown> = {
    code: sanitized.code,
    label: sanitized.label,
    updatedAt: serverTimestamp(),
  };
  const updatedMainUnit: CustomUnit = {
    ...existing,
    code: sanitized.code,
    label: sanitized.label,
    updatedAtMs: now,
  };

  if (hasConversion) {
    unitUpdateData.conversionQuantity = sanitized.conversionQuantity;
    unitUpdateData.conversionBaseUnit = sanitized.conversionBaseUnit;
    updatedMainUnit.conversionQuantity = sanitized.conversionQuantity;
    updatedMainUnit.conversionBaseUnit = sanitized.conversionBaseUnit;
  } else {
    unitUpdateData.conversionQuantity = deleteField();
    unitUpdateData.conversionBaseUnit = deleteField();
    delete updatedMainUnit.conversionQuantity;
    delete updatedMainUnit.conversionBaseUnit;
  }

  return { unitUpdateData, updatedMainUnit };
}

/** Aplica todas as atualizações confirmadas aos mapas em memória e dispara apenas os emitters afetados. */
export function applyUnitUpdateToMapsAndEmit(
  ctx: LedgerSessionCtx,
  unitId: string,
  updatedMainUnit: CustomUnit,
  updatedCustomUnitsLocal: CustomUnit[],
  updatedProductsMap: Map<string, Product>,
  kitCascade: KitCascadeResult,
  updatedIngredientsLocal: Ingredient[],
  updatedRecipesMap: Map<string, RecipeItem>,
  updatedKitItemsMap: Map<string, KitItem>
): void {
  ctx.maps.customUnits.set(unitId, updatedMainUnit);
  for (const cu of updatedCustomUnitsLocal) ctx.maps.customUnits.set(cu.id, cu);
  for (const p of updatedProductsMap.values()) ctx.maps.products.set(p.id, p);
  applyKitCascadeToMaps(ctx.maps, kitCascade);
  for (const i of updatedIngredientsLocal) ctx.maps.ingredients.set(i.id, i);
  for (const r of updatedRecipesMap.values()) ctx.maps.recipeItems.set(r.id, r);
  for (const k of updatedKitItemsMap.values()) ctx.maps.kitItems.set(k.id, k);

  ctx.emitters.customUnits();
  if (updatedProductsMap.size > 0 || kitCascade.updatedKitProducts.length > 0) {
    ctx.emitters.products();
  }
  if (updatedIngredientsLocal.length > 0) ctx.emitters.ingredients();
  if (updatedRecipesMap.size > 0) ctx.emitters.recipeItems();
  if (updatedKitItemsMap.size > 0 || kitCascade.updatedKitItems.length > 0) {
    ctx.emitters.kitItems();
  }
}
