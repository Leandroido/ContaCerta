import { beforeEach, describe, expect, it, vi } from 'vitest';
import { subscribeActiveWorkspaceBundle } from '@/src/services/workspace/workspaceBundleSubscription';

const mocks = vi.hoisted(() => ({
  onSnapshot: vi.fn(),
  getWorkspaceLogo: vi.fn(() => 'data:image/png;base64,LOCAL'),
  saveWorkspaceLogo: vi.fn(),
  mapWorkspaceDoc: vi.fn((id: string) => ({ id, name: 'Ws' })),
  mapWorkspaceMemberDoc: vi.fn((d: { id: string; role: string; email: string }) => ({
    uid: d.id,
    role: d.role,
    email: d.email,
  })),
}));

vi.mock('firebase/firestore', () => ({
  collection: vi.fn(),
  doc: vi.fn(),
  limit: vi.fn(),
  query: vi.fn(),
  onSnapshot: mocks.onSnapshot,
}));
vi.mock('@/src/services/firebase', () => ({
  db: {},
  OperationType: { GET: 'get', LIST: 'list' },
  createFirestoreError: (err: unknown, op: string, path: string) => new Error(`${op}:${path}:${String(err)}`),
}));
vi.mock('@/src/services/firestoreMappers', () => ({
  mapWorkspaceDoc: mocks.mapWorkspaceDoc,
  mapWorkspaceMemberDoc: mocks.mapWorkspaceMemberDoc,
}));
vi.mock('@/src/services/logoService', () => ({
  getWorkspaceLogo: mocks.getWorkspaceLogo,
  saveWorkspaceLogo: mocks.saveWorkspaceLogo,
}));

describe('workspaceBundleSubscription', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('assina workspace, membros ordenados (admin primeiro) e branding com fallback local', () => {
    const unsubs = [vi.fn(), vi.fn(), vi.fn()];
    mocks.onSnapshot
      .mockImplementationOnce((_ref, onNext) => {
        onNext({ exists: () => true, id: 'ws1', data: () => ({}) });
        return unsubs[0];
      })
      .mockImplementationOnce((_ref, onNext) => {
        onNext({
          docs: [
            { id: 'u2', role: 'operator', email: 'b@x.com' },
            { id: 'u1', role: 'admin', email: 'z@x.com' },
            { id: 'u3', role: 'viewer', email: 'a@x.com' },
          ],
        });
        return unsubs[1];
      })
      .mockImplementationOnce((_ref, onNext) => {
        onNext({ exists: () => false, data: () => ({}) });
        return unsubs[2];
      });

    const onWorkspace = vi.fn();
    const onMembers = vi.fn();
    const onLogo = vi.fn();
    const onError = vi.fn();

    const dispose = subscribeActiveWorkspaceBundle('ws1', { onWorkspace, onMembers, onLogo, onError });
    expect(onWorkspace).toHaveBeenCalledWith({ id: 'ws1', name: 'Ws' });
    expect(onMembers.mock.calls[0][0].map((m: { uid: string }) => m.uid)).toEqual(['u1', 'u3', 'u2']);
    expect(onLogo).toHaveBeenCalledWith('data:image/png;base64,LOCAL', true);

    dispose();
    for (const u of unsubs) expect(u).toHaveBeenCalledTimes(1);
  });

  it('atualiza cache local quando branding existe na nuvem', () => {
    mocks.onSnapshot
      .mockReturnValueOnce(vi.fn())
      .mockReturnValueOnce(vi.fn())
      .mockImplementationOnce((_ref, onNext) => {
        onNext({ exists: () => true, data: () => ({ logoDataUrl: 'data:image/png;base64,CLOUD' }) });
        return vi.fn();
      });

    const onLogo = vi.fn();
    subscribeActiveWorkspaceBundle('ws1', {
      onWorkspace: vi.fn(),
      onMembers: vi.fn(),
      onLogo,
      onError: vi.fn(),
    });

    expect(mocks.saveWorkspaceLogo).toHaveBeenCalledWith('ws1', 'data:image/png;base64,CLOUD');
    expect(onLogo).toHaveBeenCalledWith('data:image/png;base64,CLOUD', false);
  });
});
