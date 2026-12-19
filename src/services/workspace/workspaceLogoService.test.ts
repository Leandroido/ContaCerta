import { beforeEach, describe, expect, it, vi } from 'vitest';

const firestoreMocks = vi.hoisted(() => ({
  doc: vi.fn((_db: unknown, ...segments: string[]) => ({ path: segments.join('/') })),
  getDoc: vi.fn(),
  setDoc: vi.fn(),
  updateDoc: vi.fn(),
  deleteDoc: vi.fn(),
  serverTimestamp: vi.fn(() => 'SERVER_TS'),
}));

const firebaseMocks = vi.hoisted(() => ({
  db: { name: 'mock-db' },
  handleFirestoreError: vi.fn((error: unknown, operation: string, path: string): never => {
    throw new Error(`${operation}:${path}:${error instanceof Error ? error.message : String(error)}`);
  }),
  OperationType: {
    WRITE: 'write',
  },
}));

const logoMocks = vi.hoisted(() => ({
  isValidLogoDataUrl: vi.fn(() => true),
  saveWorkspaceLogo: vi.fn(),
}));

vi.mock('firebase/firestore', () => ({
  doc: firestoreMocks.doc,
  getDoc: firestoreMocks.getDoc,
  setDoc: firestoreMocks.setDoc,
  updateDoc: firestoreMocks.updateDoc,
  deleteDoc: firestoreMocks.deleteDoc,
  serverTimestamp: firestoreMocks.serverTimestamp,
}));

vi.mock('@/src/services/firebase', () => firebaseMocks);
vi.mock('@/src/services/logoService', () => logoMocks);

import {
  migrateLocalLogoToCloud,
  saveCloudWorkspaceLogo,
} from '@/src/services/workspace/workspaceLogoService';

describe('workspaceLogoService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    logoMocks.isValidLogoDataUrl.mockReturnValue(true);
  });

  it('rejeita dataUrl inválido antes de acessar o Firestore', async () => {
    logoMocks.isValidLogoDataUrl.mockReturnValueOnce(false);

    await expect(
      saveCloudWorkspaceLogo('u1', 'ws-1', 'data:invalid')
    ).rejects.toThrow('Formato ou tamanho de logotipo inválido para salvar na nuvem.');
    expect(firestoreMocks.getDoc).not.toHaveBeenCalled();
  });

  it('remove logotipo da nuvem e limpa cache local quando dataUrl é null', async () => {
    firestoreMocks.deleteDoc.mockResolvedValueOnce(undefined);

    await saveCloudWorkspaceLogo('u1', 'ws-1', null);

    expect(firestoreMocks.deleteDoc).toHaveBeenCalledWith({
      path: 'workspaces/ws-1/branding/logo',
    });
    expect(logoMocks.saveWorkspaceLogo).toHaveBeenCalledWith('ws-1', null);
  });

  it('usa setDoc quando logotipo ainda não existe e updateDoc quando já existe', async () => {
    const validUrl = 'data:image/png;base64,abc';
    firestoreMocks.getDoc.mockResolvedValueOnce({ exists: () => false });
    firestoreMocks.setDoc.mockResolvedValueOnce(undefined);

    await saveCloudWorkspaceLogo('u1', 'ws-1', validUrl);
    expect(firestoreMocks.setDoc).toHaveBeenCalledWith(
      { path: 'workspaces/ws-1/branding/logo' },
      { ownerId: 'u1', logoDataUrl: validUrl, updatedAt: 'SERVER_TS' }
    );
    expect(logoMocks.saveWorkspaceLogo).toHaveBeenCalledWith('ws-1', validUrl);

    firestoreMocks.getDoc.mockResolvedValueOnce({ exists: () => true });
    firestoreMocks.updateDoc.mockResolvedValueOnce(undefined);

    await saveCloudWorkspaceLogo('u1', 'ws-1', validUrl);
    expect(firestoreMocks.updateDoc).toHaveBeenCalledWith(
      { path: 'workspaces/ws-1/branding/logo' },
      { logoDataUrl: validUrl, updatedAt: 'SERVER_TS' }
    );
  });

  it('delega erro do Firestore ao salvar logotipo e migra logo local', async () => {
    firestoreMocks.getDoc.mockRejectedValueOnce(new Error('network'));
    await expect(
      saveCloudWorkspaceLogo('u1', 'ws-1', 'data:image/png;base64,abc')
    ).rejects.toThrow('write:workspaces/ws-1/branding/logo:network');

    firestoreMocks.setDoc.mockResolvedValueOnce(undefined);
    await migrateLocalLogoToCloud('u1', 'ws-1', 'data:image/png;base64,local');
    expect(firestoreMocks.setDoc).toHaveBeenCalledWith(
      { path: 'workspaces/ws-1/branding/logo' },
      { ownerId: 'u1', logoDataUrl: 'data:image/png;base64,local', updatedAt: 'SERVER_TS' }
    );
  });
});
