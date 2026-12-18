/**
 * Coleta operações de renomeação de sigla de unidade em unidades derivadas, produtos e ingredientes.
 */
import { doc, serverTimestamp } from 'firebase/firestore';
import { db } from '@/src/services/firebase';
import type { LedgerBatchOp } from '@/src/services/firestoreMappers';
import type { LedgerMaps } from '@/src/services/ledger/ledgerTypes';
import type { CustomUnit, Ingredient, Product } from '@/src/types/ledger';

/** Resultado das operações de renomeação nos catálogos principais. */
export interface UnitRenameCatalogResult {
  ops: LedgerBatchOp[];
  updatedCustomUnitsLocal: CustomUnit[];
  updatedProductsMap: Map<string, Product>;
  updatedIngredientsLocal: Ingredient[];
}

/** Coleta updates de renomeação em customUnits derivadas, products e ingredients. */
export function collectUnitRenameCatalogOps(opts: {
  maps: LedgerMaps;
  basePath: string;
  unitId: string;
  oldCodeLower: string;
  newCode: string;
  now: number;
  nextCustomUnitsMap: Map<string, CustomUnit>;
  nextProductsMap: Map<string, Product>;
}): UnitRenameCatalogResult {
  const ops: LedgerBatchOp[] = [];
  const updatedCustomUnitsLocal: CustomUnit[] = [];
  const updatedProductsMap = new Map<string, Product>();
  const updatedIngredientsLocal: Ingredient[] = [];

  for (const cu of opts.maps.customUnits.values()) {
    const matchesBase =
      cu.id !== opts.unitId &&
      typeof cu.conversionQuantity === 'number' &&
      cu.conversionQuantity > 0 &&
      cu.conversionBaseUnit?.trim().toLowerCase() === opts.oldCodeLower;
    if (!matchesBase) continue;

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

  for (const prod of opts.maps.products.values()) {
    if (prod.unit.trim().toLowerCase() !== opts.oldCodeLower) continue;
    const nextProd: Product = { ...prod, unit: opts.newCode, updatedAtMs: opts.now };
    ops.push({
      kind: 'update',
      ref: doc(db, opts.basePath, 'products', prod.id),
      data: { unit: opts.newCode, updatedAt: serverTimestamp() },
    });
    opts.nextProductsMap.set(prod.id, nextProd);
    updatedProductsMap.set(prod.id, nextProd);
  }

  for (const ing of opts.maps.ingredients.values()) {
    if (ing.unit.trim().toLowerCase() !== opts.oldCodeLower) continue;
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

  return { ops, updatedCustomUnitsLocal, updatedProductsMap, updatedIngredientsLocal };
}
