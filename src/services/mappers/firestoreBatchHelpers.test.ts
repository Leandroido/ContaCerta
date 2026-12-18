import { describe, expect, it, vi } from 'vitest';

const batchSet = vi.fn();
const batchUpdate = vi.fn();
const batchDelete = vi.fn();
const batchCommit = vi.fn().mockResolvedValue(undefined);
const mockDoc = vi.fn((...args: unknown[]) => ({ path: args.slice(1).join('/') }));

vi.mock('firebase/firestore', () => ({
  Timestamp: class MockTimestamp {
    constructor(private readonly ms: number) {}
    toMillis() {
      return this.ms;
    }
  },
  doc: (...args: unknown[]) => mockDoc(...args),
  writeBatch: () => ({ set: batchSet, update: batchUpdate, delete: batchDelete, commit: batchCommit }),
}));

vi.mock('@/src/services/firebase', () => ({ db: {} }));

import { commitChunkedOps, ledgerDocRef, timestampToMs } from '@/src/services/mappers/firestoreBatchHelpers';

describe('firestoreBatchHelpers', () => {
  it('converte timestamps compatíveis, cria referência de doc e divide operações em lotes', async () => {
    expect(timestampToMs({ toMillis: () => 12345 })).toBe(12345);
    expect(ledgerDocRef('workspaces/w1', 'products', 'p1')).toEqual({ path: 'workspaces/w1/products/p1' });

    const ref = { path: 'a/b' } as unknown as Parameters<typeof commitChunkedOps>[0][number]['ref'];
    await commitChunkedOps([
      { kind: 'set', ref, data: { x: 1 } },
      { kind: 'update', ref, data: { x: 2 } },
      { kind: 'delete', ref },
    ]);
    expect(batchSet).toHaveBeenCalledTimes(1);
    expect(batchUpdate).toHaveBeenCalledTimes(1);
    expect(batchDelete).toHaveBeenCalledTimes(1);
    expect(batchCommit).toHaveBeenCalledTimes(1);
  });
});
