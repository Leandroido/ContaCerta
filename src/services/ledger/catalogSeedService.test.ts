import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { LedgerEmitters, LedgerSessionCtx } from '@/src/services/ledger/ledgerTypes';
import { createEmptyLedgerMaps } from '@/src/services/ledger/ledgerTypes';

const firebaseMocks = vi.hoisted(() => ({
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

const seedBuilderMocks = vi.hoisted(() => ({
  buildMissingCatalogOps: vi.fn(),
}));

vi.mock('@/src/services/firebase', () => firebaseMocks);
vi.mock('@/src/services/firestoreMappers', () => mapperMocks);
vi.mock('@/src/services/ledger/seed/catalogSeedOpsBuilder', () => seedBuilderMocks);

import { initializeDefaultCatalogsRecords } from '@/src/services/ledger/catalogSeedService';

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

describe('catalogSeedService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('retorna zeros sem gravar no Firestore quando não há catálogos faltantes', async () => {
    seedBuilderMocks.buildMissingCatalogOps.mockReturnValueOnce({
      ops: [],
      newCategories: [],
      newUnits: [],
      newMethods: [],
    });

    const ctx = createCtx();
    const res = await initializeDefaultCatalogsRecords(ctx);

    expect(res).toEqual({ addedCategories: 0, addedUnits: 0, addedPaymentMethods: 0 });
    expect(mapperMocks.commitChunkedOps).not.toHaveBeenCalled();
  });

  it('grava catálogos padrão faltantes, sincroniza mapas locais e dispara emitters', async () => {
    const newCat = { id: 'c1', ownerId: 'user-1', name: 'Bolos', createdAtMs: 1, updatedAtMs: 1 };
    const newUnit = {
      id: 'u1',
      ownerId: 'user-1',
      code: 'cx',
      label: 'Caixa',
      createdAtMs: 1,
      updatedAtMs: 1,
    };
    const newMethod = {
      id: 'm1',
      ownerId: 'user-1',
      code: 'pix',
      label: 'Pix',
      active: true,
      sortOrder: 0,
      createdAtMs: 1,
      updatedAtMs: 1,
    };
    seedBuilderMocks.buildMissingCatalogOps.mockReturnValueOnce({
      ops: [{ kind: 'set' }],
      newCategories: [newCat],
      newUnits: [newUnit],
      newMethods: [newMethod],
    });
    mapperMocks.commitChunkedOps.mockResolvedValueOnce(undefined);

    const ctx = createCtx();
    const res = await initializeDefaultCatalogsRecords(ctx);

    expect(res).toEqual({ addedCategories: 1, addedUnits: 1, addedPaymentMethods: 1 });
    expect(ctx.maps.categories.get('c1')).toEqual(newCat);
    expect(ctx.maps.customUnits.get('u1')).toEqual(newUnit);
    expect(ctx.maps.paymentMethods.get('m1')).toEqual(newMethod);
    expect(ctx.emitters.categories).toHaveBeenCalledTimes(1);
    expect(ctx.emitters.customUnits).toHaveBeenCalledTimes(1);
    expect(ctx.emitters.paymentMethods).toHaveBeenCalledTimes(1);
  });

  it('delega erro do Firestore ao inicializar catálogos', async () => {
    seedBuilderMocks.buildMissingCatalogOps.mockReturnValueOnce({
      ops: [{ kind: 'set' }],
      newCategories: [],
      newUnits: [],
      newMethods: [],
    });
    mapperMocks.commitChunkedOps.mockRejectedValueOnce(new Error('permission-denied'));

    await expect(initializeDefaultCatalogsRecords(createCtx())).rejects.toThrow(
      'write:workspaces/ws-1/catalogs:permission-denied'
    );
  });
});
