import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createWorkspaceRecord,
  updateWorkspaceDetailsRecord,
} from '@/src/services/workspace/workspaceMutationService';

const fsMocks = vi.hoisted(() => {
  const batchSet = vi.fn();
  const batchUpdate = vi.fn();
  const batchCommit = vi.fn();
  let seq = 0;
  return {
    batchSet,
    batchUpdate,
    batchCommit,
    resetSeq: () => {
      seq = 0;
    },
    doc: vi.fn((...segments: unknown[]) => {
      if (segments.length === 1 && typeof segments[0] === 'string') {
        seq += 1;
        return { id: `auto_${seq}`, path: `${segments[0]}/auto_${seq}` };
      }
      return { id: String(segments[segments.length - 1]), path: segments.slice(1).join('/') };
    }),
    collection: vi.fn((_db: unknown, ...segments: string[]) => segments.join('/')),
    writeBatch: vi.fn(() => ({ set: batchSet, update: batchUpdate, commit: batchCommit })),
    handleFirestoreError: vi.fn((err: unknown, _op: string, _path: string) => {
      throw err;
    }),
  };
});

vi.mock('firebase/firestore', () => ({
  collection: (dbArg: unknown, ...segments: string[]) => fsMocks.collection(dbArg, ...segments),
  doc: (...args: unknown[]) => fsMocks.doc(...args),
  writeBatch: () => fsMocks.writeBatch(),
  serverTimestamp: () => 'SERVER_TS',
}));

vi.mock('@/src/services/firebase', () => ({
  db: {},
  OperationType: { CREATE: 'create', UPDATE: 'update' },
  handleFirestoreError: (err: unknown, op: string, path: string) =>
    fsMocks.handleFirestoreError(err, op, path),
}));

describe('workspaceMutationService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fsMocks.resetSeq();
  });

  it('rejects empty workspace names on create and update before touching Firestore', async () => {
    await expect(
      createWorkspaceRecord({
        uid: 'uid_1',
        userEmailLower: 'a@b.com',
        displayName: 'Dono',
        rawName: '   ',
      })
    ).rejects.toThrow('Informe um nome válido para a empresa.');

    await expect(
      updateWorkspaceDetailsRecord({
        uid: 'uid_1',
        workspaceId: 'ws_1',
        nextName: '  ',
        nextPixKey: '',
        hasOwnMembership: true,
        activeRole: 'admin',
      })
    ).rejects.toThrow('Informe um nome válido para a empresa.');

    expect(fsMocks.batchCommit).not.toHaveBeenCalled();
  });

  it('creates workspace atomically with admin member, membership and default catalogs', async () => {
    fsMocks.batchCommit.mockResolvedValueOnce(undefined);
    const wsId = await createWorkspaceRecord({
      uid: 'uid_1',
      userEmailLower: '',
      displayName: null,
      rawName: '  Doceria Sol  ',
      rawPixKey: ' 123456 ',
    });

    expect(wsId).toBe('auto_1');
    expect(fsMocks.batchSet).toHaveBeenCalled();
    expect(fsMocks.batchSet).toHaveBeenCalledWith(
      expect.objectContaining({ path: 'workspaces/auto_1/members/uid_1' }),
      expect.objectContaining({ role: 'admin', email: 'master@conta.local', displayName: 'Proprietário' })
    );

    fsMocks.batchCommit.mockRejectedValueOnce(new Error('quota-exceeded'));
    await expect(
      createWorkspaceRecord({
        uid: 'uid_1',
        userEmailLower: 'u@x.com',
        displayName: 'User',
        rawName: 'Loja 2',
      })
    ).rejects.toThrow('quota-exceeded');
    expect(fsMocks.handleFirestoreError).toHaveBeenCalledWith(
      expect.any(Error),
      'create',
      expect.stringMatching(/^workspaces\/auto_\d+$/)
    );
  });

  it('updates workspace details with or without own membership and handles update errors', async () => {
    fsMocks.batchCommit.mockResolvedValueOnce(undefined);
    await updateWorkspaceDetailsRecord({
      uid: 'uid_1',
      workspaceId: 'ws_1',
      nextName: 'Nova Empresa',
      nextPixKey: 'pix@emp.com',
      hasOwnMembership: false,
      activeRole: 'admin',
    });
    expect(fsMocks.batchUpdate).toHaveBeenCalledTimes(1);

    fsMocks.batchCommit.mockResolvedValueOnce(undefined);
    await updateWorkspaceDetailsRecord({
      uid: 'uid_1',
      workspaceId: 'ws_1',
      nextName: 'Nova Empresa 2',
      nextPixKey: '',
      hasOwnMembership: true,
      activeRole: 'admin',
    });
    expect(fsMocks.batchUpdate).toHaveBeenCalledTimes(3);

    fsMocks.batchCommit.mockRejectedValueOnce(new Error('update-denied'));
    await expect(
      updateWorkspaceDetailsRecord({
        uid: 'uid_1',
        workspaceId: 'ws_1',
        nextName: 'Empresa X',
        nextPixKey: '',
        hasOwnMembership: false,
        activeRole: 'admin',
      })
    ).rejects.toThrow('update-denied');
    expect(fsMocks.handleFirestoreError).toHaveBeenCalledWith(
      expect.any(Error),
      'update',
      'workspaces/ws_1'
    );
  });
});
