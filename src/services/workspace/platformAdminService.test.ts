import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PlatformAdmin } from '@/src/types/ledger';

const firestoreMocks = vi.hoisted(() => ({
  doc: vi.fn((_db: unknown, collectionName: string, id: string) => ({
    id,
    path: `${collectionName}/${id}`,
  })),
  setDoc: vi.fn(),
  updateDoc: vi.fn(),
  deleteDoc: vi.fn(),
  writeBatch: vi.fn(),
  serverTimestamp: vi.fn(() => 'SERVER_TS'),
  batchSet: vi.fn(),
  batchDelete: vi.fn(),
  batchCommit: vi.fn(),
}));

const firebaseMocks = vi.hoisted(() => ({
  db: { name: 'mock-db' },
  handleFirestoreError: vi.fn((error: unknown, operation: string, path: string): never => {
    throw new Error(`${operation}:${path}:${error instanceof Error ? error.message : String(error)}`);
  }),
  OperationType: {
    CREATE: 'create',
    UPDATE: 'update',
    DELETE: 'delete',
  },
}));

vi.mock('firebase/firestore', () => ({
  doc: firestoreMocks.doc,
  setDoc: firestoreMocks.setDoc,
  updateDoc: firestoreMocks.updateDoc,
  deleteDoc: firestoreMocks.deleteDoc,
  writeBatch: firestoreMocks.writeBatch,
  serverTimestamp: firestoreMocks.serverTimestamp,
}));

vi.mock('@/src/services/firebase', () => firebaseMocks);

import {
  createPlatformAdminRecord,
  deletePlatformAdminRecord,
  emailToPlatformAdminDocId,
  updatePlatformAdminRecord,
} from '@/src/services/workspace/platformAdminService';

const existingAdmins: PlatformAdmin[] = [
  {
    id: 'master_empresa_com',
    ownerId: 'owner-1',
    email: 'master@empresa.com',
    label: 'Admin Principal',
    createdAtMs: 1000,
    updatedAtMs: 1000,
  },
];

describe('platformAdminService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    firestoreMocks.writeBatch.mockReturnValue({
      set: firestoreMocks.batchSet,
      delete: firestoreMocks.batchDelete,
      commit: firestoreMocks.batchCommit.mockResolvedValue(undefined),
    });
  });

  it('normaliza e-mail em ID de documento determinístico', () => {
    expect(emailToPlatformAdminDocId('  Admin.Test+1@Empresa.COM ')).toBe('admin_test_1_empresa_com');
  });

  it('cria administrador válido e propaga erro de validação quando inválido', async () => {
    await expect(
      createPlatformAdminRecord('uid-1', { email: 'invalido', label: 'Teste' }, existingAdmins)
    ).rejects.toThrow();
    expect(firestoreMocks.setDoc).not.toHaveBeenCalled();

    firestoreMocks.setDoc.mockResolvedValueOnce(undefined);
    await createPlatformAdminRecord(
      'uid-1',
      { email: 'novo@empresa.com', label: 'Novo Admin' },
      existingAdmins
    );

    expect(firestoreMocks.setDoc).toHaveBeenCalledWith(
      { id: 'novo_empresa_com', path: 'platformAdmins/novo_empresa_com' },
      {
        ownerId: 'uid-1',
        email: 'novo@empresa.com',
        label: 'Novo Admin',
        createdAt: 'SERVER_TS',
        updatedAt: 'SERVER_TS',
      }
    );
  });

  it('delega erro do Firestore ao criar administrador', async () => {
    firestoreMocks.setDoc.mockRejectedValueOnce(new Error('permission-denied'));

    await expect(
      createPlatformAdminRecord(
        'uid-1',
        { email: 'novo@empresa.com', label: 'Novo Admin' },
        existingAdmins
      )
    ).rejects.toThrow('create:platformAdmins/novo_empresa_com:permission-denied');
  });

  it('atualiza administrador mantendo o mesmo documento quando e-mail não muda', async () => {
    firestoreMocks.updateDoc.mockResolvedValueOnce(undefined);

    await updatePlatformAdminRecord(
      'master_empresa_com',
      { email: 'master@empresa.com', label: 'Admin Atualizado' },
      existingAdmins
    );

    expect(firestoreMocks.updateDoc).toHaveBeenCalledWith(
      { id: 'master_empresa_com', path: 'platformAdmins/master_empresa_com' },
      {
        email: 'master@empresa.com',
        label: 'Admin Atualizado',
        updatedAt: 'SERVER_TS',
      }
    );
    expect(firestoreMocks.writeBatch).not.toHaveBeenCalled();
  });

  it('migra documento via batch quando o e-mail (ID) do administrador muda', async () => {
    await updatePlatformAdminRecord(
      'master_empresa_com',
      { email: 'outro@empresa.com', label: 'Admin Migrado' },
      existingAdmins
    );

    expect(firestoreMocks.writeBatch).toHaveBeenCalledWith(firebaseMocks.db);
    expect(firestoreMocks.batchSet).toHaveBeenCalledWith(
      { id: 'outro_empresa_com', path: 'platformAdmins/outro_empresa_com' },
      {
        ownerId: 'owner-1',
        email: 'outro@empresa.com',
        label: 'Admin Migrado',
        createdAt: 'SERVER_TS',
        updatedAt: 'SERVER_TS',
      }
    );
    expect(firestoreMocks.batchDelete).toHaveBeenCalledWith({
      id: 'master_empresa_com',
      path: 'platformAdmins/master_empresa_com',
    });
    expect(firestoreMocks.batchCommit).toHaveBeenCalledTimes(1);
  });

  it('delega erros de validação e Firestore ao atualizar administrador', async () => {
    await expect(
      updatePlatformAdminRecord('master_empresa_com', { email: 'ruim', label: 'X' }, existingAdmins)
    ).rejects.toThrow();

    firestoreMocks.updateDoc.mockRejectedValueOnce(new Error('network-error'));
    await expect(
      updatePlatformAdminRecord(
        'master_empresa_com',
        { email: 'master@empresa.com', label: 'Admin' },
        existingAdmins
      )
    ).rejects.toThrow('update:platformAdmins/master_empresa_com:network-error');
  });

  it('exclui administrador e delega erro do Firestore quando falha', async () => {
    firestoreMocks.deleteDoc.mockResolvedValueOnce(undefined);
    await deletePlatformAdminRecord('master_empresa_com');
    expect(firestoreMocks.deleteDoc).toHaveBeenCalledWith({
      id: 'master_empresa_com',
      path: 'platformAdmins/master_empresa_com',
    });

    firestoreMocks.deleteDoc.mockRejectedValueOnce(new Error('unavailable'));
    await expect(deletePlatformAdminRecord('master_empresa_com')).rejects.toThrow(
      'delete:platformAdmins/master_empresa_com:unavailable'
    );
  });
});
