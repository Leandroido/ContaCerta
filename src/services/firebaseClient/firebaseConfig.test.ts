import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { FirebaseApp } from 'firebase/app';

const sdkMocks = vi.hoisted(() => ({
  initializeApp: vi.fn(() => ({ name: '[DEFAULT]' })),
  getFirestore: vi.fn(() => ({ kind: 'default' })),
  initializeFirestore: vi.fn(() => ({ kind: 'persistent' })),
  persistentLocalCache: vi.fn((opts: unknown) => ({ opts })),
  persistentMultipleTabManager: vi.fn(() => ({ tabs: 'multi' })),
}));

vi.mock('firebase/app', () => ({
  initializeApp: sdkMocks.initializeApp,
}));

vi.mock('firebase/firestore', () => ({
  getFirestore: sdkMocks.getFirestore,
  initializeFirestore: sdkMocks.initializeFirestore,
  persistentLocalCache: sdkMocks.persistentLocalCache,
  persistentMultipleTabManager: sdkMocks.persistentMultipleTabManager,
}));

import { createFirestoreInstance, resolveFirebaseOptions } from './firebaseConfig';

describe('firebaseConfig', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('resolve databaseId do override quando não há variável de ambiente explícita', () => {
    const resolved = resolveFirebaseOptions({
      projectId: 'proj-test',
      firestoreDatabaseId: 'db-custom',
    });

    expect(resolved.firebaseConfig.projectId).toBeTruthy();
    expect(resolved.databaseId).toBeTruthy();
  });

  it('recua para getFirestore quando initializeFirestore lança erro', () => {
    sdkMocks.initializeFirestore.mockImplementation(() => {
      throw new Error('already initialized');
    });

    const instance = createFirestoreInstance({} as FirebaseApp, 'db-1');

    expect(sdkMocks.initializeFirestore).toHaveBeenCalledTimes(2);
    expect(sdkMocks.getFirestore).toHaveBeenCalledWith({}, 'db-1');
    expect(instance).toEqual({ kind: 'default' });
  });
});
