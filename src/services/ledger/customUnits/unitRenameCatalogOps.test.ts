import { describe, expect, it, vi } from 'vitest';

vi.mock('firebase/firestore', () => ({
  doc: (_db: unknown, ...parts: string[]) => ({ path: parts.join('/') }),
  serverTimestamp: () => 'SERVER_TS',
}));
vi.mock('@/src/services/firebase', () => ({ db: {} }));

import { collectUnitRenameCatalogOps } from '@/src/services/ledger/customUnits/unitRenameCatalogOps';
import type { LedgerMaps } from '@/src/services/ledger/ledgerTypes';
import type { CustomUnit, Ingredient, Product } from '@/src/types/ledger';

describe('unitRenameCatalogOps', () => {
  it('coleta updates para unidades derivadas, produtos e ingredientes que usam a sigla antiga', () => {
    const childUnit: CustomUnit = {
      id: 'cu-2', ownerId: 'u1', code: 'cx', label: 'Caixa',
      conversionQuantity: 10, conversionBaseUnit: 'pct', createdAtMs: 1, updatedAtMs: 1,
    };
    const product = { id: 'p1', name: 'Pão', unit: 'PCT' } as Product;
    const ingredient = {
      id: 'i1', name: 'Farinha', unit: 'pct', packageQuantity: 1, packagePriceCents: 500, notes: '',
    } as Ingredient;

    const maps = {
      customUnits: new Map([['cu-2', childUnit]]),
      products: new Map([['p1', product]]),
      ingredients: new Map([['i1', ingredient]]),
    } as unknown as LedgerMaps;
    const nextCustomUnitsMap = new Map(maps.customUnits);
    const nextProductsMap = new Map(maps.products);

    const result = collectUnitRenameCatalogOps({
      maps, basePath: 'workspaces/w1', unitId: 'cu-1', oldCodeLower: 'pct', newCode: 'pco',
      now: 99, nextCustomUnitsMap, nextProductsMap,
    });

    expect(result.ops).toHaveLength(3);
    expect(result.updatedCustomUnitsLocal[0].conversionBaseUnit).toBe('pco');
    expect(result.updatedProductsMap.get('p1')?.unit).toBe('pco');
    expect(result.updatedIngredientsLocal[0].unit).toBe('pco');
    expect(nextCustomUnitsMap.get('cu-2')?.conversionBaseUnit).toBe('pco');
    expect(nextProductsMap.get('p1')?.unit).toBe('pco');
  });
});
