import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { IngredientPriceHistoryEntry } from '@/src/types/ledger';

const mocks = vi.hoisted(() => ({
  collection: vi.fn((_db: unknown, basePath: string, name: string) => ({ path: `${basePath}/${name}` })),
  documentId: vi.fn(() => '__id__'),
  orderBy: vi.fn((f: string) => ({ type: 'orderBy', f })),
  startAfter: vi.fn((c: unknown) => ({ type: 'startAfter', c })),
  limit: vi.fn((n: number) => ({ type: 'limit', n })),
  where: vi.fn((f: string, op: string, v: string) => ({ type: 'where', f, op, v })),
  query: vi.fn((ref: unknown, ...constraints: unknown[]) => ({ ref, constraints })),
  getDocs: vi.fn(),
  mapIngredientPriceHistoryDoc: vi.fn(),
  handleFirestoreError: vi.fn((err: unknown) => {
    throw err;
  }),
}));

vi.mock('firebase/firestore', () => ({
  collection: mocks.collection,
  documentId: mocks.documentId,
  orderBy: mocks.orderBy,
  startAfter: mocks.startAfter,
  limit: mocks.limit,
  where: mocks.where,
  query: mocks.query,
  getDocs: mocks.getDocs,
}));

vi.mock('@/src/services/firebase', () => ({
  db: {},
  OperationType: { LIST: 'list' },
  handleFirestoreError: mocks.handleFirestoreError,
}));

vi.mock('@/src/services/firestoreMappers', () => ({
  mapIngredientPriceHistoryDoc: mocks.mapIngredientPriceHistoryDoc,
}));

import { fetchIngredientPriceHistoryEntries } from './ingredientPriceHistoryQueries';

describe('ingredientPriceHistoryQueries', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('filtra por ingredientId quando informado e retorna entradas mapeadas', async () => {
    const entry: IngredientPriceHistoryEntry = {
      id: 'h-1',
      ownerId: 'ws-1',
      ingredientId: 'ing-1',
      ingredientNameSnapshot: 'Farinha',
      unit: 'g',
      packageQuantity: 1000,
      packagePriceCents: 2000,
      recordedDate: '2026-03-01',
      notes: '',
      createdAtMs: 1,
    };
    mocks.getDocs.mockResolvedValueOnce({ docs: [{ id: 'h-1' }] });
    mocks.mapIngredientPriceHistoryDoc.mockReturnValueOnce(entry);

    const res = await fetchIngredientPriceHistoryEntries('ws-1', 'ing-1');

    expect(mocks.where).toHaveBeenCalledWith('ingredientId', '==', 'ing-1');
    expect(mocks.limit).toHaveBeenCalledWith(500);
    expect(res).toEqual([entry]);
  });

  it('pagina corretamente todas as entradas quando ingredientId é omitido', async () => {
    const page1Docs = Array.from({ length: 500 }, (_, i) => ({ id: `h-${i}` }));
    const page2Docs = [{ id: 'h-500' }];
    mocks.getDocs
      .mockResolvedValueOnce({ docs: page1Docs })
      .mockResolvedValueOnce({ docs: page2Docs });
    mocks.mapIngredientPriceHistoryDoc.mockImplementation((doc: { id: string }) => ({
      id: doc.id,
      ownerId: 'ws-1',
      ingredientId: 'ing-1',
      ingredientNameSnapshot: 'Farinha',
      unit: 'g',
      packageQuantity: 1000,
      packagePriceCents: 2000,
      recordedDate: '2026-03-01',
      notes: '',
      createdAtMs: 1,
    }));

    const res = await fetchIngredientPriceHistoryEntries('ws-1');

    expect(mocks.getDocs).toHaveBeenCalledTimes(2);
    expect(mocks.startAfter).toHaveBeenCalledWith({ id: 'h-499' });
    expect(res).toHaveLength(501);
  });

  it('encaminha erro ao handleFirestoreError quando getDocs falha', async () => {
    mocks.getDocs.mockRejectedValueOnce(new Error('offline'));

    await expect(fetchIngredientPriceHistoryEntries('ws-1')).rejects.toThrow('offline');
    expect(mocks.handleFirestoreError).toHaveBeenCalledWith(
      expect.any(Error),
      'list',
      'workspaces/ws-1/ingredientPriceHistory'
    );
  });
});
