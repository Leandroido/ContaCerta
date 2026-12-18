import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CollectionReference, DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';

const firestoreMocks = vi.hoisted(() => ({
  getDocs: vi.fn(),
  query: vi.fn((...args: unknown[]) => ({ args })),
  orderBy: vi.fn((...args: unknown[]) => args),
  startAfter: vi.fn((...args: unknown[]) => args),
  limit: vi.fn((n: number) => n),
  documentId: vi.fn(() => '__name__'),
}));

vi.mock('firebase/firestore', () => firestoreMocks);
vi.mock('@/src/services/firebase', () => ({
  OperationType: { LIST: 'list' },
  createFirestoreError: vi.fn((err: unknown) => (err instanceof Error ? err : new Error(String(err)))),
}));

import { paginateCollectionTail } from './pagedCollectionPaginator';

describe('pagedCollectionPaginator', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('pagina itens seguintes, atualiza o mapa local e decrements tailSyncDelta', async () => {
    const map = new Map<string, { id: string }>();
    const emit = vi.fn();
    const onTailSyncDelta = vi.fn();
    const onError = vi.fn();

    firestoreMocks.getDocs.mockResolvedValueOnce({
      docs: [{ id: 'doc-2' }, { id: 'doc-3' }],
    });

    const completed = await paginateCollectionTail({
      colRef: {} as CollectionReference<DocumentData>,
      collectionPath: 'workspaces/ws-1/products',
      initialCursor: { id: 'doc-1' } as QueryDocumentSnapshot<DocumentData>,
      map,
      mapper: (d) => ({ id: d.id }),
      emit,
      isDisposed: () => false,
      onTailSyncDelta,
      onError,
    });

    expect(completed).toBe(true);
    expect(Array.from(map.keys())).toEqual(['doc-2', 'doc-3']);
    expect(emit).toHaveBeenCalledTimes(1);
    expect(onTailSyncDelta).toHaveBeenNthCalledWith(1, 1);
    expect(onTailSyncDelta).toHaveBeenNthCalledWith(2, -1);
    expect(onError).not.toHaveBeenCalled();
  });

  it('reporta erro de leitura quando getDocs falha', async () => {
    const onError = vi.fn();
    const onTailSyncDelta = vi.fn();
    firestoreMocks.getDocs.mockRejectedValueOnce(new Error('network fail'));

    const completed = await paginateCollectionTail({
      colRef: {} as CollectionReference<DocumentData>,
      collectionPath: 'workspaces/ws-1/sales',
      initialCursor: { id: 'doc-1' } as QueryDocumentSnapshot<DocumentData>,
      map: new Map(),
      mapper: (d) => ({ id: d.id }),
      emit: vi.fn(),
      isDisposed: () => false,
      onTailSyncDelta,
      onError,
    });

    expect(completed).toBe(false);
    expect(onError).toHaveBeenCalledTimes(1);
    expect(onTailSyncDelta).toHaveBeenLastCalledWith(-1);
  });
});
