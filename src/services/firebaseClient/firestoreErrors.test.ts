import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { User } from 'firebase/auth';

const errorLogMocks = vi.hoisted(() => ({
  recordErrorLog: vi.fn(),
}));

vi.mock('@/src/services/errorLogService', () => ({
  recordErrorLog: errorLogMocks.recordErrorLog,
}));

import { buildFirestoreError, OperationType } from './firestoreErrors';

describe('firestoreErrors', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  it('serializa contexto do usuário autenticado e registra log de erro do Firestore', () => {
    const user = {
      uid: 'u-1',
      email: 'admin@loja.com',
      emailVerified: true,
      isAnonymous: false,
      tenantId: null,
      providerData: [{ providerId: 'google.com', email: 'admin@loja.com' }],
    } as unknown as User;

    const err = buildFirestoreError(
      new Error('Missing or insufficient permissions'),
      OperationType.WRITE,
      'workspaces/ws-1/sales/s-1',
      user
    );

    const parsed = JSON.parse(err.message);
    expect(parsed).toMatchObject({
      error: 'Missing or insufficient permissions',
      operationType: 'write',
      path: 'workspaces/ws-1/sales/s-1',
      authInfo: {
        userId: 'u-1',
        email: 'admin@loja.com',
        emailVerified: true,
      },
    });
    expect(errorLogMocks.recordErrorLog).toHaveBeenCalledWith(
      expect.objectContaining({
        source: 'firestore',
        operation: 'write',
        path: 'workspaces/ws-1/sales/s-1',
        ownerId: 'u-1',
      })
    );
  });
});
