import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SubscriptionParams } from '@/src/services/ledger/ledgerTypes';

const listenerMocks = vi.hoisted(() => ({
  unsubPage1: vi.fn(),
  unsubRecent: vi.fn(),
  onSnapshot: vi.fn(),
  paginateCollectionTail: vi.fn(),
  tryScheduleSubscriptionRetry: vi.fn(),
  clearScheduledRetry: vi.fn(),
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

vi.mock('@/src/services/ledger/subscriptions/pagedCollectionPaginator', () => ({
  paginateCollectionTail: listenerMocks.paginateCollectionTail,
}));

vi.mock('@/src/services/ledger/subscriptions/subscriptionRetry', () => ({
  createSubscriptionRetryState: vi.fn(() => ({ timer: null, attempts: 0 })),
  clearScheduledRetry: listenerMocks.clearScheduledRetry,
  tryScheduleSubscriptionRetry: listenerMocks.tryScheduleSubscriptionRetry,
}));

import { FIRESTORE_PAGE_SIZE } from '@/src/utils/collectionSync';
import { setupPagedCollectionSubscription } from './pagedCollectionListener';

function createParams() {
  return {
    workspaceId: 'ws-1',
    cursorsMap: new Map(),
    onCollectionLoaded: vi.fn(),
    onTruncatedHistory: vi.fn(),
    onTailSyncDelta: vi.fn(),
    onError: vi.fn(),
    isStale: () => false,
  } as unknown as SubscriptionParams;
}

describe('pagedCollectionListener', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    listenerMocks.paginateCollectionTail.mockResolvedValue(true);
    listenerMocks.tryScheduleSubscriptionRetry.mockReturnValue(false);
  });

  it('emite documentos da primeira página, marca coleção carregada e limpa listener no cleanup', () => {
    const map = new Map<string, { id: string }>();
    const emit = vi.fn();
    const params = createParams();

    listenerMocks.onSnapshot.mockImplementation((_q, onNext: (snap: { docs: Array<{ id: string }> }) => void) => {
      onNext({ docs: [{ id: 'p-1' }, { id: 'p-2' }] });
      return listenerMocks.unsubPage1;
    });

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
    expect(params.onCollectionLoaded).toHaveBeenCalledWith('products');

    unsubscribe();
    expect(listenerMocks.clearScheduledRetry).toHaveBeenCalledTimes(1);
    expect(listenerMocks.unsubPage1).toHaveBeenCalledTimes(1);
  });

  it('anexa listener de recentes e registra cursor/truncamento quando autoPaginate é false em página cheia', () => {
    const map = new Map<string, { id: string }>();
    const emit = vi.fn();
    const params = createParams();
    const fullPage = Array.from({ length: FIRESTORE_PAGE_SIZE }, (_, i) => ({ id: `p-${i}` }));
    const captured: { recentNext: ((snap: { docs: Array<{ id: string }> }) => void) | null } = {
      recentNext: null,
    };

    listenerMocks.onSnapshot
      .mockImplementationOnce((_q, onNext: (snap: { docs: Array<{ id: string }> }) => void) => {
        onNext({ docs: fullPage });
        return listenerMocks.unsubPage1;
      })
      .mockImplementationOnce((_q, onNext: (snap: { docs: Array<{ id: string }> }) => void) => {
        captured.recentNext = onNext;
        return listenerMocks.unsubRecent;
      });

    const unsubscribe = setupPagedCollectionSubscription({
      basePath: 'workspaces/ws-1',
      collectionName: 'sales',
      recentOrderField: 'createdAt',
      map,
      mapper: (d) => ({ id: d.id }),
      emit,
      autoPaginate: false,
      isDisposed: () => false,
      params,
    });

    expect(params.cursorsMap.get('sales')).toEqual({ id: `p-${FIRESTORE_PAGE_SIZE - 1}` });
    expect(params.onTruncatedHistory).toHaveBeenCalledWith(true);
    expect(listenerMocks.paginateCollectionTail).not.toHaveBeenCalled();

    captured.recentNext?.({ docs: [{ id: 'recent-1' }] });
    expect(map.has('recent-1')).toBe(true);
    expect(emit).toHaveBeenCalledTimes(2);

    unsubscribe();
    expect(listenerMocks.unsubRecent).toHaveBeenCalledTimes(1);
  });

  it('dispara paginação de cauda em página cheia quando autoPaginate está ativo', async () => {
    const map = new Map<string, { id: string }>();
    const emit = vi.fn();
    const params = createParams();
    const fullPage = Array.from({ length: FIRESTORE_PAGE_SIZE }, (_, i) => ({ id: `i-${i}` }));

    listenerMocks.onSnapshot
      .mockImplementationOnce((_q, onNext: (snap: { docs: Array<{ id: string }> }) => void) => {
        onNext({ docs: fullPage });
        return listenerMocks.unsubPage1;
      })
      .mockImplementationOnce(() => listenerMocks.unsubRecent);

    setupPagedCollectionSubscription({
      basePath: 'workspaces/ws-1',
      collectionName: 'saleItems',
      recentOrderField: 'createdAt',
      map,
      mapper: (d) => ({ id: d.id }),
      emit,
      isDisposed: () => false,
      params,
    });

    await Promise.resolve();
    expect(listenerMocks.paginateCollectionTail).toHaveBeenCalledWith(
      expect.objectContaining({
        collectionPath: 'workspaces/ws-1/saleItems',
        initialCursor: { id: `i-${FIRESTORE_PAGE_SIZE - 1}` },
      })
    );
  });

  it('trata erro com retry reanexando listener e delega erro fatal para onError', () => {
    const params = createParams();
    const captured: { errorHandler: ((err: unknown) => void) | null } = { errorHandler: null };
    let disposed = false;

    listenerMocks.onSnapshot
      .mockImplementationOnce((_q, _onNext, onError: (err: unknown) => void) => {
        captured.errorHandler = onError;
        return listenerMocks.unsubPage1;
      })
      .mockImplementationOnce((_q, _onNext, onError: (err: unknown) => void) => {
        captured.errorHandler = onError;
        return listenerMocks.unsubPage1;
      });

    listenerMocks.tryScheduleSubscriptionRetry.mockImplementationOnce(
      (_state: unknown, _err: unknown, clearSubs: () => void, retry: () => void) => {
        clearSubs();
        retry();
        return true;
      }
    );

    setupPagedCollectionSubscription({
      basePath: 'workspaces/ws-1',
      collectionName: 'products',
      recentOrderField: 'updatedAt',
      map: new Map(),
      mapper: (d) => ({ id: d.id }),
      emit: vi.fn(),
      isDisposed: () => disposed,
      params,
    });

    // Primeiro erro aciona retry e reanexa
    captured.errorHandler?.(new Error('transient'));
    expect(listenerMocks.onSnapshot).toHaveBeenCalledTimes(2);
    expect(params.onError).not.toHaveBeenCalled();

    // Segundo erro não faz retry e propaga para onError
    listenerMocks.tryScheduleSubscriptionRetry.mockReturnValueOnce(false);
    captured.errorHandler?.(new Error('fatal'));
    expect(params.onError).toHaveBeenCalledTimes(1);

    // Após descartar, erro deve ser ignorado
    disposed = true;
    captured.errorHandler?.(new Error('after-dispose'));
    expect(params.onError).toHaveBeenCalledTimes(1);
  });
});
