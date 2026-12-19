import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import type { LedgerEmitters } from '@/src/services/ledger/ledgerTypes';
import { createEmptyLedgerMaps } from '@/src/services/ledger/ledgerTypes';

const firebaseMocks = vi.hoisted(() => ({
  handleFirestoreError: vi.fn((error: unknown, operation: string, path: string): never => {
    throw new Error(`${operation}:${path}:${error instanceof Error ? error.message : String(error)}`);
  }),
  OperationType: {
    LIST: 'list',
  },
}));

const fetcherMocks = vi.hoisted(() => ({
  fetchAllCollectionPages: vi.fn(),
  loadOlderCollectionPage: vi.fn(),
}));

vi.mock('@/src/services/firebase', () => firebaseMocks);
vi.mock('@/src/services/ledger/queries/pagedCollectionFetchers', () => fetcherMocks);

import { fetchAllLedgerMaps, loadOlderPagedHistory } from '@/src/services/ledger/ledgerQueries';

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

describe('ledgerQueries', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('carrega todas as 12 coleções em paralelo para sincronização completa', async () => {
    fetcherMocks.fetchAllCollectionPages.mockImplementation(
      async (_basePath: string, name: string) => new Map([[`${name}-1`, { id: `${name}-1` }]])
    );

    const maps = await fetchAllLedgerMaps('ws-1');

    expect(fetcherMocks.fetchAllCollectionPages).toHaveBeenCalledTimes(12);
    expect(maps.products.has('products-1')).toBe(true);
    expect(maps.payments.has('payments-1')).toBe(true);
  });

  it('delega erro do Firestore ao falhar carregamento completo', async () => {
    fetcherMocks.fetchAllCollectionPages.mockRejectedValueOnce(new Error('quota-exceeded'));

    await expect(fetchAllLedgerMaps('ws-1')).rejects.toThrow(
      'list:workspaces/ws-1/full-history:quota-exceeded'
    );
  });

  it('carrega páginas antigas e indica se ainda restam cursores abertos', async () => {
    const maps = createEmptyLedgerMaps();
    const emitters = createEmitters();
    const cursorsMap = new Map<string, QueryDocumentSnapshot<DocumentData>>();

    fetcherMocks.loadOlderCollectionPage.mockResolvedValue(undefined);
    expect(await loadOlderPagedHistory('ws-1', maps, emitters, cursorsMap)).toBe(false);
    expect(fetcherMocks.loadOlderCollectionPage).toHaveBeenCalledTimes(3);

    cursorsMap.set('sales', {} as QueryDocumentSnapshot<DocumentData>);
    expect(await loadOlderPagedHistory('ws-1', maps, emitters, cursorsMap)).toBe(true);
  });
});
