import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { LedgerEmitters, LedgerSessionCtx } from '@/src/services/ledger/ledgerTypes';
import { createEmptyLedgerMaps } from '@/src/services/ledger/ledgerTypes';
import type { Product } from '@/src/types/ledger';

const firestoreMocks = vi.hoisted(() => ({
  collection: vi.fn((_db: unknown, basePath: string, name: string) => ({ path: `${basePath}/${name}` })),
  doc: vi.fn((...args: unknown[]) => {
    if (args.length === 1) {
      return { id: 'kit-new-1', path: 'workspaces/ws-1/products/kit-new-1' };
    }
    const [, basePath, colName, docId] = args as [unknown, string, string, string];
    return { id: docId, path: `${basePath}/${colName}/${docId}` };
  }),
  serverTimestamp: vi.fn(() => 'SERVER_TS'),
}));

const firebaseMocks = vi.hoisted(() => ({
  db: { name: 'mock-db' },
  handleFirestoreError: vi.fn((error: unknown, operation: string, path: string): never => {
    throw new Error(`${operation}:${path}:${error instanceof Error ? error.message : String(error)}`);
  }),
  OperationType: {
    WRITE: 'write',
  },
}));

const mapperMocks = vi.hoisted(() => ({
  commitChunkedOps: vi.fn(),
}));

const recipeOpsMocks = vi.hoisted(() => ({
  buildRecipeLineOps: vi.fn(() => ({ ops: [], createdLocalRecipeItems: [] })),
}));

const kitBuilderMocks = vi.hoisted(() => ({
  buildKitProductWriteOp: vi.fn(() => ({ kind: 'set', ref: { path: 'p' }, data: {} })),
  buildKitItemCreateOps: vi.fn(() => ({
    ops: [{ kind: 'set', ref: { path: 'ki' }, data: {} }],
    createdLocalKitItems: [
      {
        id: 'ki-new-1',
        ownerId: 'user-1',
        kitProductId: 'kit-new-1',
        componentProductId: 'p1',
        componentNameSnapshot: 'Bolo',
        quantity: 2,
        unitCostCentsSnapshot: 500,
        createdAtMs: 1,
      },
    ],
  })),
}));

const cascadeMocks = vi.hoisted(() => ({
  collectAffectedKitUpdates: vi.fn(() => ({ ops: [], updatedKitProducts: [], updatedKitItems: [] })),
  applyKitCascadeToMaps: vi.fn(),
}));

vi.mock('firebase/firestore', () => ({
  collection: firestoreMocks.collection,
  doc: firestoreMocks.doc,
  serverTimestamp: firestoreMocks.serverTimestamp,
}));

vi.mock('@/src/services/firebase', () => firebaseMocks);
vi.mock('@/src/services/firestoreMappers', () => mapperMocks);
vi.mock('@/src/services/ledger/productRecipeOps', () => recipeOpsMocks);
vi.mock('@/src/services/ledger/kits/kitBatchOpsBuilders', () => kitBuilderMocks);
vi.mock('@/src/services/ledger/kitCostCascade', () => cascadeMocks);

import { saveProductWithKitRecord } from '@/src/services/ledger/productKitService';

function createCtx(): LedgerSessionCtx {
  const emitters: LedgerEmitters = {
    products: vi.fn(),
    categories: vi.fn(),
    customUnits: vi.fn(),
    paymentMethods: vi.fn(),
    ingredients: vi.fn(),
    ingredientPriceHistory: vi.fn(),
    recipeItems: vi.fn(),
    kitItems: vi.fn(),
    customers: vi.fn(),
    sales: vi.fn(),
    saleItems: vi.fn(),
    payments: vi.fn(),
  };
  const ctx: LedgerSessionCtx = {
    uid: 'user-1',
    workspaceId: 'ws-1',
    maps: createEmptyLedgerMaps(),
    emitters,
  };
  const component: Product = {
    id: 'p1',
    ownerId: 'user-1',
    name: 'Bolo',
    sku: '',
    category: 'Bolos',
    unit: 'un',
    unitPriceCents: 2000,
    costPriceCents: 500,
    active: true,
    createdAtMs: 1,
    updatedAtMs: 1,
  };
  ctx.maps.products.set('p1', component);
  return ctx;
}

describe('productKitService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mapperMocks.commitChunkedOps.mockResolvedValue(undefined);
  });

  it('cria um novo kit em lote, atualiza mapas locais e dispara emitters', async () => {
    const ctx = createCtx();

    const id = await saveProductWithKitRecord(ctx, {
      name: 'Kit Festa',
      sku: 'KIT-1',
      category: 'Kits',
      unit: 'un',
      unitPriceCents: 5000,
      active: true,
      pricingMode: 'sum',
      items: [{ componentProductId: 'p1', quantity: 2 }],
    });

    expect(id).toBe('kit-new-1');
    expect(mapperMocks.commitChunkedOps).toHaveBeenCalledTimes(1);
    expect(ctx.maps.products.get('kit-new-1')?.isKit).toBe(true);
    expect(ctx.maps.kitItems.has('ki-new-1')).toBe(true);
    expect(cascadeMocks.collectAffectedKitUpdates).not.toHaveBeenCalled();
    expect(ctx.emitters.products).toHaveBeenCalledTimes(1);
    expect(ctx.emitters.kitItems).toHaveBeenCalledTimes(1);
    expect(ctx.emitters.recipeItems).not.toHaveBeenCalled();
  });

  it('edita kit existente removendo itens antigos, aplicando cascata e emitindo recipeItems', async () => {
    const ctx = createCtx();
    ctx.maps.products.set('kit-1', {
      id: 'kit-1',
      ownerId: 'user-1',
      name: 'Kit Antigo',
      sku: '',
      category: 'Kits',
      unit: 'un',
      unitPriceCents: 4000,
      costPriceCents: 500,
      active: true,
      isKit: true,
      kitPricingMode: 'sum',
      createdAtMs: 10,
      updatedAtMs: 10,
    });
    ctx.maps.kitItems.set('old-ki', {
      id: 'old-ki',
      ownerId: 'user-1',
      kitProductId: 'kit-1',
      componentProductId: 'p1',
      componentProductNameSnapshot: 'Bolo',
      componentUnitSnapshot: 'un',
      quantity: 1,
      createdAtMs: 10,
      updatedAtMs: 10,
    });
    ctx.maps.recipeItems.set('old-ri', {
      id: 'old-ri',
      ownerId: 'user-1',
      productId: 'kit-1',
      ingredientId: 'ing-1',
      ingredientNameSnapshot: 'Fita',
      quantity: 1,
      unit: 'un',
      createdAtMs: 10,
      updatedAtMs: 10,
    });

    const id = await saveProductWithKitRecord(ctx, {
      productId: 'kit-1',
      name: 'Kit Atualizado',
      sku: 'KIT-2',
      category: 'Kits',
      unit: 'un',
      unitPriceCents: 5500,
      active: true,
      pricingMode: 'sum',
      items: [{ componentProductId: 'p1', quantity: 2 }],
    });

    expect(id).toBe('kit-1');
    expect(cascadeMocks.collectAffectedKitUpdates).toHaveBeenCalledTimes(1);
    expect(cascadeMocks.applyKitCascadeToMaps).toHaveBeenCalledTimes(1);
    expect(ctx.maps.kitItems.has('old-ki')).toBe(false);
    expect(ctx.maps.recipeItems.has('old-ri')).toBe(false);
    expect(ctx.emitters.recipeItems).toHaveBeenCalledTimes(1);
  });

  it('delega erro do Firestore ao falhar gravação do kit', async () => {
    mapperMocks.commitChunkedOps.mockRejectedValueOnce(new Error('permission-denied'));

    await expect(
      saveProductWithKitRecord(createCtx(), {
        name: 'Kit Erro',
        sku: '',
        category: 'Kits',
        unit: 'un',
        unitPriceCents: 3000,
        active: true,
        pricingMode: 'sum',
        items: [{ componentProductId: 'p1', quantity: 1 }],
      })
    ).rejects.toThrow('write:workspaces/ws-1/products/kit-new-1:permission-denied');
  });
});
