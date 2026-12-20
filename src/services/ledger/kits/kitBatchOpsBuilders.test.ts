import { describe, expect, it, vi } from 'vitest';
import type { DocumentReference } from 'firebase/firestore';
import type { Product } from '@/src/types/ledger';

vi.mock('firebase/firestore', () => ({
  collection: vi.fn((...args: unknown[]) => ({ path: args.slice(1).join('/') })),
  doc: vi.fn((...args: unknown[]) => ({ id: 'ki-1', path: args.slice(1).join('/') })),
  deleteField: vi.fn(() => '__DELETE__'),
  serverTimestamp: vi.fn(() => '__TS__'),
}));

vi.mock('@/src/services/firebase', () => ({ db: {} }));

import { buildKitItemCreateOps, buildKitProductWriteOp } from './kitBatchOpsBuilders';

describe('kitBatchOpsBuilders', () => {
  it('gera op de update removendo campos de receita quando em modo edição', () => {
    const op = buildKitProductWriteOp({
      isEditing: true,
      productRef: { id: 'kit-1', path: 'workspaces/ws-1/products/kit-1' } as DocumentReference,
      uid: 'u-1',
      baseFields: { name: 'Kit Festa' },
      sanitizedCostPriceCents: 1200,
      pricingMode: 'sum',
    });

    expect(op.kind).toBe('update');
    if (op.kind !== 'delete') {
      expect(op.data).toMatchObject({
        name: 'Kit Festa',
        costPriceCents: 1200,
        isKit: true,
        recipeYield: '__DELETE__',
      });
    }
  });

  it('gera ops e espelhos locais para os itens componentes do kit', () => {
    const comp: Product = {
      id: 'p-1',
      ownerId: 'ws-1',
      sku: 'P01',
      name: 'Brigadeiro',
      category: 'Doces',
      unit: 'un',
      unitPriceCents: 400,
      active: true,
      showInSales: true,
      createdAtMs: 1,
      updatedAtMs: 1,
    };

    const { ops, createdLocalKitItems } = buildKitItemCreateOps({
      basePath: 'workspaces/ws-1',
      uid: 'u-1',
      kitProductId: 'kit-1',
      items: [{ componentProductId: 'p-1', quantity: 6 }],
      productsById: new Map([['p-1', comp]]),
      now: 5000,
    });

    expect(ops).toHaveLength(1);
    expect(createdLocalKitItems[0]).toMatchObject({
      id: 'ki-1',
      kitProductId: 'kit-1',
      componentProductId: 'p-1',
      quantity: 6,
    });
  });

  it('gera ops de criação (com e sem custo) e edição removendo costPriceCents indefinido', () => {
    const ref = { id: 'kit-2', path: 'workspaces/ws-1/products/kit-2' } as DocumentReference;

    const editNoCost = buildKitProductWriteOp({
      isEditing: true,
      productRef: ref,
      uid: 'u-1',
      baseFields: { name: 'Kit Sem Custo' },
      sanitizedCostPriceCents: undefined,
      pricingMode: 'average',
    });
    expect(editNoCost.kind).toBe('update');
    if (editNoCost.kind !== 'delete') {
      expect(editNoCost.data.costPriceCents).toBe('__DELETE__');
      expect(editNoCost.data.kitPricingMode).toBe('average');
    }

    const createWithCost = buildKitProductWriteOp({
      isEditing: false,
      productRef: ref,
      uid: 'u-1',
      baseFields: { name: 'Kit Novo' },
      sanitizedCostPriceCents: 900,
      pricingMode: 'sum',
    });
    expect(createWithCost.kind).toBe('set');
    if (createWithCost.kind !== 'delete') {
      expect(createWithCost.data).toMatchObject({ ownerId: 'u-1', isKit: true, costPriceCents: 900 });
    }

    const createNoCost = buildKitProductWriteOp({
      isEditing: false,
      productRef: ref,
      uid: 'u-1',
      baseFields: { name: 'Kit Novo Sem Custo' },
      sanitizedCostPriceCents: undefined,
      pricingMode: 'sum',
    });
    expect(createNoCost.kind).toBe('set');
    if (createNoCost.kind !== 'delete') {
      expect('costPriceCents' in createNoCost.data).toBe(false);
    }
  });
});
