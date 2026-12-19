import { beforeEach, describe, expect, it, vi } from 'vitest';

const firestoreMocks = vi.hoisted(() => ({
  collection: vi.fn((_db: unknown, ...segments: string[]) => ({ colPath: segments.join('/') })),
  doc: vi.fn((_db: unknown, ...segments: string[]) => ({ path: segments.join('/') })),
  query: vi.fn((ref: unknown, ...constraints: unknown[]) => ({ ref, constraints })),
  where: vi.fn((field: string, op: string, value: string) => ({ field, op, value })),
  limit: vi.fn((n: number) => ({ limit: n })),
  getDoc: vi.fn(),
  getDocs: vi.fn(),
  deleteDoc: vi.fn(),
  writeBatch: vi.fn(),
  batchDelete: vi.fn(),
  batchCommit: vi.fn(),
}));

const firebaseMocks = vi.hoisted(() => ({
  db: { name: 'mock-db' },
  handleFirestoreError: vi.fn((error: unknown, operation: string, path: string): never => {
    throw new Error(`${operation}:${path}:${error instanceof Error ? error.message : String(error)}`);
  }),
  OperationType: {
    DELETE: 'delete',
  },
}));

const logoMocks = vi.hoisted(() => ({
  saveWorkspaceLogo: vi.fn(),
}));

vi.mock('firebase/firestore', () => ({
  collection: firestoreMocks.collection,
  doc: firestoreMocks.doc,
  query: firestoreMocks.query,
  where: firestoreMocks.where,
  limit: firestoreMocks.limit,
  getDoc: firestoreMocks.getDoc,
  getDocs: firestoreMocks.getDocs,
  deleteDoc: firestoreMocks.deleteDoc,
  writeBatch: firestoreMocks.writeBatch,
}));

vi.mock('@/src/services/firebase', () => firebaseMocks);
vi.mock('@/src/services/logoService', () => logoMocks);

import {
  clearCloudErrorLogsRecords,
  deleteWorkspaceCascadeRecord,
} from '@/src/services/workspace/workspaceCleanupService';

describe('workspaceCleanupService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    firestoreMocks.writeBatch.mockReturnValue({
      delete: firestoreMocks.batchDelete,
      commit: firestoreMocks.batchCommit.mockResolvedValue(undefined),
    });
  });

  it('exclui subcoleções, convites, memberships e documento raiz da empresa em cascata', async () => {
    firestoreMocks.getDoc.mockResolvedValueOnce({
      exists: () => true,
      data: () => ({ ownerId: 'owner-1' }),
    });
    firestoreMocks.getDocs.mockImplementation(async (q: { ref: { colPath: string } }) => {
      if (q.ref.colPath === 'workspaces/ws-1/members') {
        return {
          empty: false,
          docs: [{ id: 'member-2', ref: { path: 'workspaces/ws-1/members/member-2' } }],
        };
      }
      if (q.ref.colPath === 'workspaceInvites') {
        return {
          empty: false,
          docs: [{ id: 'inv-1', ref: { path: 'workspaceInvites/inv-1' } }],
        };
      }
      return { empty: true, docs: [] };
    });
    firestoreMocks.deleteDoc.mockResolvedValueOnce(undefined);

    await deleteWorkspaceCascadeRecord('ws-1');

    expect(firestoreMocks.batchDelete).toHaveBeenCalledWith({
      path: 'workspaces/ws-1/members/member-2',
    });
    expect(firestoreMocks.batchDelete).toHaveBeenCalledWith({
      path: 'workspaceInvites/inv-1',
    });
    expect(firestoreMocks.batchDelete).toHaveBeenCalledWith({
      path: 'users/owner-1/memberships/ws-1',
    });
    expect(firestoreMocks.batchDelete).toHaveBeenCalledWith({
      path: 'users/member-2/memberships/ws-1',
    });
    expect(firestoreMocks.deleteDoc).toHaveBeenCalledWith({ path: 'workspaces/ws-1' });
    expect(logoMocks.saveWorkspaceLogo).toHaveBeenCalledWith('ws-1', null);
  });

  it('delega erro do Firestore ao falhar exclusão em cascata', async () => {
    firestoreMocks.getDoc.mockRejectedValueOnce(new Error('permission-denied'));

    await expect(deleteWorkspaceCascadeRecord('ws-1')).rejects.toThrow(
      'delete:workspaces/ws-1:permission-denied'
    );
  });

  it('limpa logs de erro em nuvem e delega erro quando falha', async () => {
    firestoreMocks.getDocs.mockResolvedValueOnce({
      empty: false,
      docs: [{ id: 'log-1', ref: { path: 'workspaces/ws-1/errorLogs/log-1' } }],
    });
    await clearCloudErrorLogsRecords('ws-1');
    expect(firestoreMocks.batchDelete).toHaveBeenCalledWith({
      path: 'workspaces/ws-1/errorLogs/log-1',
    });
    expect(firestoreMocks.batchCommit).toHaveBeenCalledTimes(1);

    firestoreMocks.getDocs.mockRejectedValueOnce(new Error('unavailable'));
    await expect(clearCloudErrorLogsRecords('ws-1')).rejects.toThrow(
      'delete:workspaces/ws-1/errorLogs:unavailable'
    );
  });
});
