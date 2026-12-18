import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SubscriptionParams } from '@/src/services/ledger/ledgerTypes';

const listenerMocks = vi.hoisted(() => ({
  unsubPage1: vi.fn(),
  onSnapshot: vi.fn(),
}));

vi.mock('firebase/firestore', () => ({
  collection: vi.fn(() => ({})),
  documentId: vi.fn(() => '__name__'),
  limit: vi.fn((n: number) => n),
  orderBy: vi.fn((...args: unknown[]) => args),
  query: vi.fn((...args: unknown[]) => ({ args })),
  startAfter: vi.fn(),
  getDocs: vi.fn(),
  onSnapshot: listenerMocks.onSnapshot,
}));

vi.mock('@/src/services/firebase', () => ({
  db: {},
  OperationType: { LIST: 'list' },
  createFirestoreError: vi.fn((err: unknown) => (err instanceof Error ? err : new Error(String(err)))),
}));

import { setupPagedCollectionSubscription } from './pagedCollectionListener';

describe('pagedCollectionListener', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('emite documentos da primeira página, marca coleção carregada e limpa listener no cleanup', () => {
    const map = new Map<string, { id: string }>();
    const emit = vi.fn();
    const onCollectionLoaded = vi.fn();
    const onError = vi.fn();

    listenerMocks.onSnapshot.mockImplementation((_q, onNext: (snap: { docs: Array<{ id: string }> }) => void) => {
      onNext({ docs: [{ id: 'p-1' }, { id: 'p-2' }] });
      return listenerMocks.unsubPage1;
    });

    const params = {
      workspaceId: 'ws-1',
      cursorsMap: new Map(),
      onCollectionLoaded,
      onTruncatedHistory: vi.fn(),
      onTailSyncDelta: vi.fn(),
      onError,
      isStale: () => false,
    } as unknown as SubscriptionParams;

    const unsubscribe = setupPagedCollectionSubscription({
      basePath: 'workspaces/ws-1',
      collectionName: 'products',
      recentOrderField: 'updatedAt',
      map,
      mapper: (d) => ({ id: d.id }),
      emit,
      isDisposed: () => false,
      params,
    });

    expect(Array.from(map.keys())).toEqual(['p-1', 'p-2']);
    expect(emit).toHaveBeenCalledTimes(1);
    expect(onCollectionLoaded).toHaveBeenCalledWith('products');

    unsubscribe();
    expect(listenerMocks.unsubPage1).toHaveBeenCalledTimes(1);
  });
});
