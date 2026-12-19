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
});
