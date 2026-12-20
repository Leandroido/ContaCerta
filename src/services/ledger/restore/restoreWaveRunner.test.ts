import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { LedgerCollectionKey } from '@/src/services/firestoreMappers';

const waveMocks = vi.hoisted(() => ({
  commitChunkedOps: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('firebase/firestore', () => ({
  doc: vi.fn((...args: unknown[]) => ({ path: args.slice(1).join('/') })),
  serverTimestamp: vi.fn(() => '__TS__'),
}));

vi.mock('@/src/services/firebase', () => ({ db: {} }));
vi.mock('@/src/services/firestoreMappers', () => ({
  commitChunkedOps: waveMocks.commitChunkedOps,
}));

import { executeRestoreWave } from './restoreWaveRunner';

describe('restoreWaveRunner', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('pula registros existentes em modo skip_existing e cria novos em lote', async () => {
    const existingMap = new Map([{ id: 'cat-1', name: 'Existente' }].map((i) => [i.id, i]));
    const changedCollections = new Set<LedgerCollectionKey>();
    const counters = { importedCount: 0, updatedCount: 0, skippedCount: 0 };

    await executeRestoreWave({
      basePath: 'workspaces/ws-1',
      uid: 'u-1',
      now: 1000,
      mode: 'skip_existing',
      colName: 'categories',
      items: [
        { id: 'cat-1', name: 'Existente' },
        { id: 'cat-2', name: 'Nova Categoria' },
      ],
      existingMap,
      toPayload: (i) => ({ name: i.name }),
      changedCollections,
      counters,
    });

    expect(counters).toEqual({ importedCount: 1, updatedCount: 0, skippedCount: 1 });
    expect(waveMocks.commitChunkedOps).toHaveBeenCalledTimes(1);
    expect(existingMap.get('cat-2')?.name).toBe('Nova Categoria');
    expect(changedCollections.has('categories')).toBe(true);
  });

  it('atualiza registros existentes em update_existing, omite updatedAt em append-only e não muta mapa se commit falhar', async () => {
    const existingMap = new Map([
      ['p-1', { id: 'p-1', name: 'Antigo', ownerId: 'orig-u', createdAtMs: 50 }],
    ]);
    const changedCollections = new Set<LedgerCollectionKey>();
    const counters = { importedCount: 0, updatedCount: 0, skippedCount: 0 };

    await executeRestoreWave({
      basePath: 'workspaces/ws-1',
      uid: 'new-u',
      now: 9000,
      mode: 'update_existing',
      colName: 'products',
      items: [{ id: 'p-1', name: 'Atualizado', ownerId: 'x', createdAtMs: 1 }],
      existingMap,
      toPayload: (i) => ({ name: i.name }),
      changedCollections,
      counters,
    });

    expect(counters).toEqual({ importedCount: 0, updatedCount: 1, skippedCount: 0 });
    expect(existingMap.get('p-1')).toEqual({
      id: 'p-1',
      name: 'Atualizado',
      ownerId: 'orig-u',
      createdAtMs: 50,
      updatedAtMs: 9000,
    });

    const appendMap = new Map<string, { id: string; amount: number }>();
    await executeRestoreWave({
      basePath: 'workspaces/ws-1',
      uid: 'u-1',
      now: 2000,
      mode: 'skip_existing',
      colName: 'payments',
      items: [{ id: 'pay-1', amount: 100 }],
      existingMap: appendMap,
      toPayload: (i) => ({ amount: i.amount }),
      hasUpdatedAt: false,
      changedCollections,
      counters,
    });
    expect(appendMap.get('pay-1')).toEqual({
      id: 'pay-1',
      amount: 100,
      ownerId: 'u-1',
      createdAtMs: 2000,
    });

    waveMocks.commitChunkedOps.mockRejectedValueOnce(new Error('write-fail'));
    const failMap = new Map<string, { id: string; name: string }>();
    const failChanged = new Set<LedgerCollectionKey>();
    await expect(
      executeRestoreWave({
        basePath: 'workspaces/ws-1',
        uid: 'u-1',
        now: 3000,
        mode: 'skip_existing',
        colName: 'categories',
        items: [{ id: 'cat-fail', name: 'Falha' }],
        existingMap: failMap,
        toPayload: (i) => ({ name: i.name }),
        changedCollections: failChanged,
        counters,
      })
    ).rejects.toThrow('write-fail');
    expect(failMap.has('cat-fail')).toBe(false);
    expect(failChanged.has('categories')).toBe(false);
  });
});
