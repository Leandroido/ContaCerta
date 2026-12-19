import { describe, expect, it } from 'vitest';
import type { LedgerSessionCtx } from '@/src/services/ledger/ledgerTypes';
import type { Product } from '@/src/types/ledger';
import { validateAndPrepareKitSave } from './kitValidationHelpers';

const componentProduct: Product = {
  id: 'p-1',
  ownerId: 'ws-1',
  sku: 'P01',
  name: 'Trufa',
  category: 'Doces',
  unit: 'un',
  unitPriceCents: 500,
  costPriceCents: 200,
  active: true,
  showInSales: true,
  createdAtMs: 1,
  updatedAtMs: 1,
};

describe('kitValidationHelpers', () => {
  it('valida componentes e calcula custo consolidado do kit', () => {
    const ctx = {
      workspaceId: 'ws-1',
      uid: 'u-1',
      maps: {
        products: new Map([['p-1', componentProduct]]),
        kitItems: new Map(),
        customUnits: new Map(),
        ingredients: new Map(),
      },
    } as unknown as LedgerSessionCtx;

    const prepared = validateAndPrepareKitSave(ctx, {
      name: 'Caixa 4 Trufas',
      sku: 'KIT01',
      category: 'Doces',
      unit: 'cx',
      unitPriceCents: 2200,
      active: true,
      pricingMode: 'sum',
      items: [{ componentProductId: 'p-1', quantity: 4 }],
    });

    expect(prepared.sanitizedBaseFields.name).toBe('Caixa 4 Trufas');
    expect(prepared.sanitizedCostPriceCents).toBe(800);
    expect(prepared.resolvedShowInSales).toBe(true);
  });

  it('rejeita kit sem itens componentes', () => {
    const ctx = {
      workspaceId: 'ws-1',
      uid: 'u-1',
      maps: {
        products: new Map([['p-1', componentProduct]]),
        kitItems: new Map(),
        customUnits: new Map(),
        ingredients: new Map(),
      },
    } as unknown as LedgerSessionCtx;

    expect(() =>
      validateAndPrepareKitSave(ctx, {
        name: 'Kit Vazio',
        sku: 'KIT00',
        category: 'Doces',
        unit: 'cx',
        unitPriceCents: 1000,
        active: true,
        pricingMode: 'sum',
        items: [],
      })
    ).toThrow();
  });
});
