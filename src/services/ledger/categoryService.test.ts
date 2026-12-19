import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { LedgerEmitters, LedgerSessionCtx } from '@/src/services/ledger/ledgerTypes';
import { createEmptyLedgerMaps } from '@/src/services/ledger/ledgerTypes';
import type { Product, ProductCategory } from '@/src/types/ledger';

const firestoreMocks = vi.hoisted(() => ({
  collection: vi.fn((_db: unknown, basePath: string, name: string) => ({ path: `${basePath}/${name}` })),
  doc: vi.fn((...args: unknown[]) => {
    if (args.length === 1) {
      return { id: 'cat-new-1', path: 'workspaces/ws-1/categories/cat-new-1' };
    }
    const [, basePath, colName, docId] = args as [unknown, string, string, string];
    return { id: docId, path: `${basePath}/${colName}/${docId}` };
  }),
  setDoc: vi.fn(),
  deleteDoc: vi.fn(),
  serverTimestamp: vi.fn(() => 'SERVER_TS'),
}));

const firebaseMocks = vi.hoisted(() => ({
  db: { name: 'mock-db' },
  handleFirestoreError: vi.fn((error: unknown, operation: string, path: string): never => {
    throw new Error(`${operation}:${path}:${error instanceof Error ? error.message : String(error)}`);
  }),
  OperationType: {
    CREATE: 'create',
    UPDATE: 'update',
    DELETE: 'delete',
  },
}));

const mapperMocks = vi.hoisted(() => ({
  commitChunkedOps: vi.fn(),
}));

vi.mock('firebase/firestore', () => ({
  collection: firestoreMocks.collection,
  doc: firestoreMocks.doc,
  setDoc: firestoreMocks.setDoc,
  deleteDoc: firestoreMocks.deleteDoc,
  serverTimestamp: firestoreMocks.serverTimestamp,
}));

vi.mock('@/src/services/firebase', () => firebaseMocks);
vi.mock('@/src/services/firestoreMappers', () => mapperMocks);

import {
  createCategoryRecord,
  deleteCategoryRecord,
  updateCategoryRecord,
} from '@/src/services/ledger/categoryService';

function createEmitters(): LedgerEmitters {
  return {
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
}

function createCtx(): LedgerSessionCtx {
  return {
    uid: 'user-1',
    workspaceId: 'ws-1',
    maps: createEmptyLedgerMaps(),
    emitters: createEmitters(),
  };
}

function makeProduct(id: string, category: string): Product {
  return {
    id,
    ownerId: 'user-1',
    name: `Produto ${id}`,
    sku: `SKU-${id}`,
    category,
    unit: 'un',
    unitPriceCents: 1500,
    costPriceCents: 800,
    active: true,
    isKit: false,
    createdAtMs: 100,
    updatedAtMs: 100,
  };
}

function makeCategory(id: string, name: string): ProductCategory {
  return {
    id,
    ownerId: 'user-1',
    name,
    createdAtMs: 100,
    updatedAtMs: 100,
  };
}

describe('categoryService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('cria categoria válida, atualiza mapa local e dispara emitter', async () => {
    const ctx = createCtx();
    firestoreMocks.setDoc.mockResolvedValueOnce(undefined);

    const created = await createCategoryRecord(ctx, { name: '  Bolos  ' });

    expect(created.id).toBe('cat-new-1');
    expect(created.name).toBe('Bolos');
    expect(ctx.maps.categories.get('cat-new-1')).toEqual(created);
    expect(ctx.emitters.categories).toHaveBeenCalledTimes(1);
    expect(firestoreMocks.setDoc).toHaveBeenCalledWith(
      { id: 'cat-new-1', path: 'workspaces/ws-1/categories/cat-new-1' },
      {
        ownerId: 'user-1',
        name: 'Bolos',
        createdAt: 'SERVER_TS',
        updatedAt: 'SERVER_TS',
      }
    );
  });

  it('rejeita criação inválida e delega erro do Firestore', async () => {
    const ctx = createCtx();

    await expect(createCategoryRecord(ctx, { name: '   ' })).rejects.toThrow();
    expect(firestoreMocks.setDoc).not.toHaveBeenCalled();

    firestoreMocks.setDoc.mockRejectedValueOnce(new Error('permission-denied'));
    await expect(createCategoryRecord(ctx, { name: 'Doces' })).rejects.toThrow(
      'create:workspaces/ws-1/categories/cat-new-1:permission-denied'
    );
  });

  it('atualiza categoria e propaga novo nome aos produtos vinculados', async () => {
    const ctx = createCtx();
    ctx.maps.categories.set('cat-1', makeCategory('cat-1', 'Bolos'));
    ctx.maps.products.set('p1', makeProduct('p1', 'Bolos'));
    ctx.maps.products.set('p2', makeProduct('p2', 'Salgados'));
    mapperMocks.commitChunkedOps.mockResolvedValueOnce(undefined);

    await updateCategoryRecord(ctx, 'cat-1', { name: 'Bolos Caseiros' });

    expect(mapperMocks.commitChunkedOps).toHaveBeenCalledTimes(1);
    const ops = mapperMocks.commitChunkedOps.mock.calls[0][0] as Array<{ kind: string; ref: { path: string }; data: { category?: string; name?: string } }>;
    expect(ops).toHaveLength(2);
    expect(ctx.maps.categories.get('cat-1')?.name).toBe('Bolos Caseiros');
    expect(ctx.maps.products.get('p1')?.category).toBe('Bolos Caseiros');
    expect(ctx.maps.products.get('p2')?.category).toBe('Salgados');
    expect(ctx.emitters.categories).toHaveBeenCalledTimes(1);
    expect(ctx.emitters.products).toHaveBeenCalledTimes(1);
  });

  it('trata categoria inexistente, entrada inválida e falha do Firestore na atualização', async () => {
    const ctx = createCtx();
    await expect(updateCategoryRecord(ctx, 'inexistente', { name: 'Tortas' })).rejects.toThrow(
      'Categoria não encontrada.'
    );

    ctx.maps.categories.set('cat-1', makeCategory('cat-1', 'Bolos'));
    await expect(updateCategoryRecord(ctx, 'cat-1', { name: '  ' })).rejects.toThrow();

    mapperMocks.commitChunkedOps.mockRejectedValueOnce(new Error('aborted'));
    await expect(updateCategoryRecord(ctx, 'cat-1', { name: 'Tortas' })).rejects.toThrow(
      'update:workspaces/ws-1/categories/cat-1:aborted'
    );
  });

  it('não emite atualização de produtos quando nenhum produto é afetado', async () => {
    const ctx = createCtx();
    ctx.maps.categories.set('cat-1', makeCategory('cat-1', 'Bolos'));
    mapperMocks.commitChunkedOps.mockResolvedValueOnce(undefined);

    await updateCategoryRecord(ctx, 'cat-1', { name: 'Bolos' });

    expect(ctx.emitters.categories).toHaveBeenCalledTimes(1);
    expect(ctx.emitters.products).not.toHaveBeenCalled();
  });

  it('ignora exclusão inexistente, bloqueia com produtos vinculados e exclui quando livre', async () => {
    const ctx = createCtx();
    await deleteCategoryRecord(ctx, 'nao-existe');
    expect(firestoreMocks.deleteDoc).not.toHaveBeenCalled();

    ctx.maps.categories.set('cat-1', makeCategory('cat-1', 'Bolos'));
    ctx.maps.products.set('p1', makeProduct('p1', 'bolos'));
    await expect(deleteCategoryRecord(ctx, 'cat-1')).rejects.toThrow(
      'Há 1 produto(s) vinculado(s) à categoria "Bolos"'
    );
    expect(firestoreMocks.deleteDoc).not.toHaveBeenCalled();

    ctx.maps.products.clear();
    firestoreMocks.deleteDoc.mockResolvedValueOnce(undefined);
    await deleteCategoryRecord(ctx, 'cat-1');

    expect(firestoreMocks.deleteDoc).toHaveBeenCalledWith({
      id: 'cat-1',
      path: 'workspaces/ws-1/categories/cat-1',
    });
    expect(ctx.maps.categories.has('cat-1')).toBe(false);
    expect(ctx.emitters.categories).toHaveBeenCalledTimes(1);
  });

  it('delega erro do Firestore ao excluir categoria', async () => {
    const ctx = createCtx();
    ctx.maps.categories.set('cat-1', makeCategory('cat-1', 'Bolos'));
    firestoreMocks.deleteDoc.mockRejectedValueOnce(new Error('unavailable'));

    await expect(deleteCategoryRecord(ctx, 'cat-1')).rejects.toThrow(
      'delete:workspaces/ws-1/categories/cat-1:unavailable'
    );
  });
});
