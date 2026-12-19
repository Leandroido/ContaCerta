import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { LedgerEmitters, LedgerSessionCtx } from '@/src/services/ledger/ledgerTypes';
import { createEmptyLedgerMaps } from '@/src/services/ledger/ledgerTypes';

let idSeq = 0;
const firestoreMocks = vi.hoisted(() => ({
  collection: vi.fn((_db: unknown, basePath: string, name: string) => ({ path: `${basePath}/${name}` })),
  doc: vi.fn((colRef: { path: string }) => {
    idSeq += 1;
    return { id: `doc-${idSeq}`, path: `${colRef.path}/doc-${idSeq}` };
  }),
  serverTimestamp: vi.fn(() => 'SERVER_TS'),
  writeBatch: vi.fn(),
  batchSet: vi.fn(),
  batchCommit: vi.fn(),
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

vi.mock('firebase/firestore', () => ({
  collection: firestoreMocks.collection,
  doc: firestoreMocks.doc,
  serverTimestamp: firestoreMocks.serverTimestamp,
  writeBatch: firestoreMocks.writeBatch,
}));

vi.mock('@/src/services/firebase', () => firebaseMocks);

import { seedSampleDataRecords } from '@/src/services/ledger/sampleSeedService';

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
  return { uid: 'user-1', workspaceId: 'ws-1', maps: createEmptyLedgerMaps(), emitters };
}

describe('sampleSeedService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    idSeq = 0;
    firestoreMocks.writeBatch.mockReturnValue({
      set: firestoreMocks.batchSet,
      commit: firestoreMocks.batchCommit.mockResolvedValue(undefined),
    });
  });

  it('não faz nada quando já existem produtos ou clientes cadastrados', async () => {
    const ctx = createCtx();
    ctx.maps.products.set('p1', {
      id: 'p1',
      ownerId: 'user-1',
      name: 'Bolo',
      sku: '',
      category: 'Geral',
      unit: 'un',
      unitPriceCents: 1000,
      active: true,
      createdAtMs: 1,
      updatedAtMs: 1,
    });

    await seedSampleDataRecords(ctx);
    expect(firestoreMocks.writeBatch).not.toHaveBeenCalled();
  });

  it('cria lote de demonstração completo quando a empresa está vazia', async () => {
    await seedSampleDataRecords(createCtx());

    // 3 produtos + 2 clientes + 2 vendas + 3 itens + 1 pagamento = 11 registros
    expect(firestoreMocks.batchSet).toHaveBeenCalledTimes(11);
    expect(firestoreMocks.batchCommit).toHaveBeenCalledTimes(1);
  });

  it('delega erro do Firestore ao falhar commit do seed', async () => {
    firestoreMocks.batchCommit.mockRejectedValueOnce(new Error('permission-denied'));

    await expect(seedSampleDataRecords(createCtx())).rejects.toThrow(
      'write:workspaces/ws-1/seed:permission-denied'
    );
  });
});
