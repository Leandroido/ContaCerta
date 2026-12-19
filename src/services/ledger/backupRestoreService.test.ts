import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { LedgerEmitters, LedgerSessionCtx } from '@/src/services/ledger/ledgerTypes';
import { createEmptyLedgerMaps } from '@/src/services/ledger/ledgerTypes';
import type { ParsedWorkspaceBackup } from '@/src/utils/databaseRestore';

const waveMocks = vi.hoisted(() => ({
  executeRestoreWave: vi.fn(),
}));

vi.mock('@/src/services/ledger/restore/restoreWaveRunner', () => waveMocks);

import { importWorkspaceBackupRecords } from '@/src/services/ledger/backupRestoreService';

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

function emptyBackup(): ParsedWorkspaceBackup {
  return {
    version: 1,
    exportedAtIso: '2026-03-01T00:00:00.000Z',
    categories: [],
    customUnits: [],
    paymentMethods: [],
    ingredients: [],
    products: [],
    recipeItems: [],
    kitItems: [],
    ingredientPriceHistory: [],
    customers: [],
    sales: [],
    saleItems: [],
    payments: [],
    warnings: [],
  } as unknown as ParsedWorkspaceBackup;
}

describe('backupRestoreService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('executa as 12 ondas na ordem de dependências e dispara emitters apenas das coleções alteradas', async () => {
    const calledOrder: string[] = [];
    waveMocks.executeRestoreWave.mockImplementation(
      async (params: {
        colName: string;
        changedCollections: Set<string>;
        counters: { importedCount: number; updatedCount: number; skippedCount: number };
      }) => {
        calledOrder.push(params.colName);
        if (params.colName === 'categories' || params.colName === 'sales') {
          params.changedCollections.add(params.colName);
          params.counters.importedCount += 1;
        }
      }
    );

    const ctx = createCtx();
    const counters = await importWorkspaceBackupRecords(ctx, emptyBackup(), 'update_existing');

    expect(calledOrder).toEqual([
      'categories',
      'customUnits',
      'paymentMethods',
      'ingredients',
      'products',
      'recipeItems',
      'kitItems',
      'ingredientPriceHistory',
      'customers',
      'sales',
      'saleItems',
      'payments',
    ]);
    expect(counters).toEqual({ importedCount: 2, updatedCount: 0, skippedCount: 0 });
    expect(ctx.emitters.categories).toHaveBeenCalledTimes(1);
    expect(ctx.emitters.sales).toHaveBeenCalledTimes(1);
    expect(ctx.emitters.products).not.toHaveBeenCalled();
  });
});
