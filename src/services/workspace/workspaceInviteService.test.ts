import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  acceptWorkspaceInviteRecord,
  createWorkspaceInviteRecord,
  deleteWorkspaceInviteRecord,
} from '@/src/services/workspace/workspaceInviteService';
import type { Workspace, WorkspaceInvite, WorkspaceMember } from '@/src/types/ledger';

const fsMocks = vi.hoisted(() => {
  const batchSet = vi.fn();
  const batchUpdate = vi.fn();
  const batchCommit = vi.fn();
  return {
    batchSet,
    batchUpdate,
    batchCommit,
    deleteDoc: vi.fn(),
    doc: vi.fn((...segments: unknown[]) => ({
      id: String(segments[segments.length - 1] ?? 'inv_auto'),
      path: segments.slice(1).join('/'),
    })),
    collection: vi.fn((_db: unknown, name: string) => name),
    writeBatch: vi.fn(() => ({ set: batchSet, update: batchUpdate, commit: batchCommit })),
    handleFirestoreError: vi.fn((err: unknown, _op: string, _path: string) => {
      throw err;
    }),
  };
});

vi.mock('firebase/firestore', () => ({
  collection: (dbArg: unknown, name: string) => fsMocks.collection(dbArg, name),
  doc: (...args: unknown[]) => fsMocks.doc(...args),
  deleteDoc: (ref: unknown) => fsMocks.deleteDoc(ref),
  writeBatch: () => fsMocks.writeBatch(),
  serverTimestamp: () => 'SERVER_TS',
}));

vi.mock('@/src/services/firebase', () => ({
  db: {},
  OperationType: { CREATE: 'create', WRITE: 'write', DELETE: 'delete' },
  handleFirestoreError: (err: unknown, op: string, path: string) =>
    fsMocks.handleFirestoreError(err, op, path),
}));

const workspace: Workspace = {
  id: 'ws_1',
  name: 'Padaria Central',
  ownerId: 'uid_admin',
  createdAtMs: 100,
  updatedAtMs: 100,
};

const existingMember: WorkspaceMember = {
  uid: 'uid_2',
  workspaceId: 'ws_1',
  email: 'membro@empresa.com',
  displayName: 'Membro',
  role: 'operator',
  inviteId: 'inv_0',
  joinedAtMs: 200,
};

const pendingInvite: WorkspaceInvite = {
  id: 'inv_1',
  workspaceId: 'ws_1',
  workspaceName: 'Padaria Central',
  invitedEmail: 'pendente@empresa.com',
  role: 'viewer',
  invitedByUid: 'uid_admin',
  invitedByEmail: 'admin@empresa.com',
  status: 'pending',
  createdAtMs: 300,
};

describe('workspaceInviteService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects invalid email, self-invite, duplicate member and duplicate pending invite', async () => {
    const baseParams = {
      uid: 'uid_admin',
      userEmailLower: 'admin@empresa.com',
      workspace,
      role: 'operator' as const,
      members: [existingMember],
      sentInvites: [pendingInvite],
    };

    await expect(createWorkspaceInviteRecord({ ...baseParams, rawEmail: 'invalido' })).rejects.toThrow();
    await expect(
      createWorkspaceInviteRecord({ ...baseParams, rawEmail: 'ADMIN@empresa.com' })
    ).rejects.toThrow('Você já faz parte desta empresa.');
    await expect(
      createWorkspaceInviteRecord({ ...baseParams, rawEmail: 'membro@empresa.com' })
    ).rejects.toThrow('Este e-mail já pertence à equipe.');
    await expect(
      createWorkspaceInviteRecord({ ...baseParams, rawEmail: 'pendente@empresa.com' })
    ).rejects.toThrow('Já existe um convite pendente para este e-mail.');
    expect(fsMocks.batchCommit).not.toHaveBeenCalled();
  });

  it('creates pending invite and delegates Firestore errors on failure', async () => {
    fsMocks.doc.mockReturnValueOnce({ id: 'inv_new', path: 'workspaceInvites/inv_new' });
    fsMocks.batchCommit.mockResolvedValueOnce(undefined);

    const created = await createWorkspaceInviteRecord({
      uid: 'uid_admin',
      userEmailLower: 'admin@empresa.com',
      workspace,
      rawEmail: '  Novo@Empresa.com ',
      role: 'operator',
      members: [],
      sentInvites: [],
    });

    expect(created).toMatchObject({
      id: 'inv_new',
      invitedEmail: 'novo@empresa.com',
      status: 'pending',
    });
    expect(fsMocks.batchSet).toHaveBeenCalledTimes(1);

    fsMocks.doc.mockReturnValueOnce({ id: 'inv_err', path: 'workspaceInvites/inv_err' });
    fsMocks.batchCommit.mockRejectedValueOnce(new Error('permission-denied'));
    await expect(
      createWorkspaceInviteRecord({
        uid: 'uid_admin',
        userEmailLower: 'admin@empresa.com',
        workspace,
        rawEmail: 'outro@empresa.com',
        role: 'viewer',
        members: [],
        sentInvites: [],
      })
    ).rejects.toThrow('permission-denied');
    expect(fsMocks.handleFirestoreError).toHaveBeenCalledWith(
      expect.any(Error),
      'create',
      'workspaceInvites/inv_err'
    );
  });

  it('accepts invite atomically with member + membership + invite update and handles delete/errors', async () => {
    fsMocks.batchCommit.mockResolvedValueOnce(undefined);
    await acceptWorkspaceInviteRecord({
      uid: 'uid_guest',
      userEmailLower: 'guest@empresa.com',
      displayName: 'Convidado',
      invite: pendingInvite,
    });

    expect(fsMocks.batchSet).toHaveBeenCalledTimes(2);
    expect(fsMocks.batchUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'inv_1' }),
      { status: 'accepted' }
    );

    fsMocks.batchCommit.mockRejectedValueOnce(new Error('write-failed'));
    await expect(
      acceptWorkspaceInviteRecord({
        uid: 'uid_guest',
        userEmailLower: 'guest@empresa.com',
        displayName: null,
        invite: pendingInvite,
      })
    ).rejects.toThrow('write-failed');
    expect(fsMocks.handleFirestoreError).toHaveBeenCalledWith(
      expect.any(Error),
      'write',
      'workspaceInvites/inv_1'
    );

    fsMocks.deleteDoc.mockResolvedValueOnce(undefined);
    await deleteWorkspaceInviteRecord('inv_1');
    expect(fsMocks.deleteDoc).toHaveBeenCalledTimes(1);

    fsMocks.deleteDoc.mockRejectedValueOnce(new Error('delete-failed'));
    await expect(deleteWorkspaceInviteRecord('inv_1')).rejects.toThrow('delete-failed');
    expect(fsMocks.handleFirestoreError).toHaveBeenCalledWith(
      expect.any(Error),
      'delete',
      'workspaceInvites/inv_1'
    );
  });
});
