import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';

const firestoreMocks = vi.hoisted(() => ({
  collection: vi.fn((_db: unknown, basePath: string, name: string) => ({ path: `${basePath}/${name}` })),
  documentId: vi.fn(() => '__id__'),
  orderBy: vi.fn((f: string) => ({ type: 'orderBy', f })),
  startAfter: vi.fn((c: unknown) => ({ type: 'startAfter', c })),
  limit: vi.fn((n: number) => ({ type: 'limit', n })),
  query: vi.fn((ref: unknown, ...constraints: unknown[]) => ({ ref, constraints })),
  getDocs: vi.fn(),
}));

vi.mock('firebase/firestore', () => firestoreMocks);
vi.mock('@/src/services/firebase', () => ({ db: {} }));

import { FIRESTORE_PAGE_SIZE } from '@/src/utils/collectionSync';
import { fetchAllCollectionPages, loadOlderCollectionPage } from './pagedCollectionFetchers';

function makeSnapDoc(id: string) {
  return { id, data: () => ({ name: id }) } as unknown as QueryDocumentSnapshot<DocumentData>;
}

describe('pagedCollectionFetchers', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('pagina até receber página incompleta em fetchAllCollectionPages', async () => {
    const fullPage = Array.from({ length: FIRESTORE_PAGE_SIZE }, (_, i) => makeSnapDoc(`id-${i}`));
    const lastPage = [makeSnapDoc('id-final')];
    firestoreMocks.getDocs
      .mockResolvedValueOnce({ docs: fullPage })
      .mockResolvedValueOnce({ docs: lastPage });

    const map = await fetchAllCollectionPages('workspaces/ws-1', 'products', (d) => ({
      id: d.id,
    }));

    expect(firestoreMocks.getDocs).toHaveBeenCalledTimes(2);
    expect(map.size).toBe(FIRESTORE_PAGE_SIZE + 1);
    expect(map.get('id-final')).toEqual({ id: 'id-final' });
  });

  it('atualiza mapa, emite e remove cursor quando página antiga chega ao fim', async () => {
    const cursorDoc = makeSnapDoc('cursor-1');
    const cursorsMap = new Map<string, QueryDocumentSnapshot<DocumentData>>([['sales', cursorDoc]]);
    const targetMap = new Map<string, { id: string }>();
    const emit = vi.fn();

    firestoreMocks.getDocs.mockResolvedValueOnce({
      docs: [makeSnapDoc('s-old')],
    });

    await loadOlderCollectionPage(
      'workspaces/ws-1',
      'sales',
      targetMap,
      (d) => ({ id: d.id }),
      emit,
      cursorsMap
    );

    expect(targetMap.get('s-old')).toEqual({ id: 's-old' });
    expect(emit).toHaveBeenCalledTimes(1);
    expect(cursorsMap.has('sales')).toBe(false);
  });
});
