import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getAuth: vi.fn(),
  doc: vi.fn((...args: unknown[]) => ({ path: args.slice(1).join('/') })),
  getDocFromServer: vi.fn(() => Promise.resolve({})),
  setDoc: vi.fn(() => Promise.resolve()),
  serverTimestamp: vi.fn(() => 'ts'),
  registerCloudErrorWriter: vi.fn(),
  buildFirestoreError: vi.fn((error: unknown, op: string, path: string | null) => new Error(`${op}:${path}:${String(error)}`)),
}));

vi.mock('firebase/auth', () => ({
  getAuth: mocks.getAuth,
  GoogleAuthProvider: class {
    addScope = vi.fn();
  },
}));
vi.mock('firebase/firestore', () => ({
  doc: mocks.doc,
  getDocFromServer: mocks.getDocFromServer,
  serverTimestamp: mocks.serverTimestamp,
  setDoc: mocks.setDoc,
}));
vi.mock('@/src/services/firebaseClient/firebaseConfig', () => ({
  initializeFirebaseAppAndDb: () => ({ app: { name: 'app' }, db: { name: 'db' } }),
}));
vi.mock('@/src/services/errorLogService', () => ({
  registerCloudErrorWriter: mocks.registerCloudErrorWriter,
}));
vi.mock('@/src/services/firebaseClient/firestoreErrors', () => ({
  OperationType: { GET: 'get', LIST: 'list', CREATE: 'create', UPDATE: 'update', DELETE: 'delete', WRITE: 'write' },
  buildFirestoreError: mocks.buildFirestoreError,
}));

describe('firebase service', () => {
  const authMock: { currentUser: { uid: string; emailVerified: boolean } | null } = {
    currentUser: { uid: 'u1', emailVerified: true },
  };

  beforeEach(() => {
    vi.clearAllMocks();
    authMock.currentUser = { uid: 'u1', emailVerified: true };
    mocks.getAuth.mockReturnValue(authMock);
  });

  it('registra writer de erro em nuvem, cria/lança erro estruturado e testa conexão', async () => {
    vi.resetModules();
    const mod = await import('@/src/services/firebase');
    expect(mocks.registerCloudErrorWriter).toHaveBeenCalledTimes(1);

    const err = mod.createFirestoreError(new Error('boom'), mod.OperationType.GET, 'workspaces/w1');
    expect(err.message).toContain('get:workspaces/w1');
    expect(() => mod.handleFirestoreError('x', mod.OperationType.WRITE, 'p')).toThrow('write:p:x');

    await mod.testConnection();
    expect(mocks.getDocFromServer).toHaveBeenCalledTimes(1);

    authMock.currentUser = null;
    await mod.testConnection();
    expect(mocks.getDocFromServer).toHaveBeenCalledTimes(1);
  });

  it('grava erro na nuvem somente quando usuário verificado coincide com ownerId', async () => {
    vi.resetModules();
    await import('@/src/services/firebase');
    const writer = mocks.registerCloudErrorWriter.mock.calls[0][0] as (entry: Record<string, unknown>) => Promise<void>;

    await writer({
      id: 'e1',
      workspaceId: 'ws1',
      ownerId: 'outro',
      userEmail: 'a@b.com',
      source: 'firestore',
      operation: 'get',
      path: 'p',
      message: 'm',
      details: '',
      buildId: 'b1',
    });
    expect(mocks.setDoc).not.toHaveBeenCalled();

    await writer({
      id: 'e2',
      workspaceId: 'ws1',
      ownerId: 'u1',
      userEmail: 'a@b.com',
      source: 'firestore',
      operation: 'get',
      path: 'p',
      message: 'm',
      details: '',
      buildId: 'b1',
    });
    expect(mocks.setDoc).toHaveBeenCalledTimes(1);
  });
});
