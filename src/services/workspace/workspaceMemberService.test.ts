import { beforeEach, describe, expect, it, vi } from 'vitest';

const firestoreMocks = vi.hoisted(() => ({
  doc: vi.fn((_db: unknown, ...segments: string[]) => ({
    path: segments.join('/'),
  })),
  updateDoc: vi.fn(),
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
    UPDATE: 'update',
    DELETE: 'delete',
  },
}));

vi.mock('firebase/firestore', () => ({
  doc: firestoreMocks.doc,
  updateDoc: firestoreMocks.updateDoc,
  writeBatch: firestoreMocks.writeBatch,
}));

vi.mock('@/src/services/firebase', () => firebaseMocks);

import {
  removeWorkspaceMemberRecord,
  updateWorkspaceMemberRoleRecord,
} from '@/src/services/workspace/workspaceMemberService';

describe('workspaceMemberService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    firestoreMocks.writeBatch.mockReturnValue({
      delete: firestoreMocks.batchDelete,
      commit: firestoreMocks.batchCommit.mockResolvedValue(undefined),
    });
  });

  it('atualiza papel e nome de exibição do membro e delega erro do Firestore', async () => {
    firestoreMocks.updateDoc.mockResolvedValueOnce(undefined);
    await updateWorkspaceMemberRoleRecord('ws-1', 'uid-2', 'operator', 'Maria');

    expect(firestoreMocks.updateDoc).toHaveBeenCalledWith(
      { path: 'workspaces/ws-1/members/uid-2' },
      { role: 'operator', displayName: 'Maria' }
    );

    firestoreMocks.updateDoc.mockRejectedValueOnce(new Error('permission-denied'));
    await expect(
      updateWorkspaceMemberRoleRecord('ws-1', 'uid-2', 'viewer', 'Maria')
    ).rejects.toThrow('update:workspaces/ws-1/members/uid-2:permission-denied');
  });

  it('remove membro e membership em lote atômico e delega erro do Firestore', async () => {
    await removeWorkspaceMemberRecord('ws-1', 'uid-2');

    expect(firestoreMocks.writeBatch).toHaveBeenCalledWith(firebaseMocks.db);
    expect(firestoreMocks.batchDelete).toHaveBeenCalledWith({
      path: 'workspaces/ws-1/members/uid-2',
    });
    expect(firestoreMocks.batchDelete).toHaveBeenCalledWith({
      path: 'users/uid-2/memberships/ws-1',
    });
    expect(firestoreMocks.batchCommit).toHaveBeenCalledTimes(1);

    firestoreMocks.batchCommit.mockRejectedValueOnce(new Error('unavailable'));
    await expect(removeWorkspaceMemberRecord('ws-1', 'uid-2')).rejects.toThrow(
      'delete:workspaces/ws-1/members/uid-2:unavailable'
    );
  });
});
