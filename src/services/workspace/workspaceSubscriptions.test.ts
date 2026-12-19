import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  subscribeAllWorkspaces,
  subscribeCloudErrorLogs,
  subscribePendingInvites,
  subscribePlatformAdmins,
  subscribeSentInvites,
  subscribeUserMemberships,
} from '@/src/services/workspace/workspaceSubscriptions';

const mocks = vi.hoisted(() => ({
  onSnapshot: vi.fn(),
  where: vi.fn((...args: unknown[]) => ({ where: args })),
}));

vi.mock('firebase/firestore', () => ({
  collection: vi.fn((...args: unknown[]) => ({ collection: args })),
  limit: vi.fn((n: number) => ({ limit: n })),
  orderBy: vi.fn((...args: unknown[]) => ({ orderBy: args })),
  query: vi.fn((...args: unknown[]) => ({ query: args })),
  where: mocks.where,
  onSnapshot: mocks.onSnapshot,
}));
vi.mock('@/src/services/firebase', () => ({
  db: {},
  OperationType: { LIST: 'list' },
  createFirestoreError: (err: unknown, op: string, path: string) => new Error(`${op}:${path}:${String(err)}`),
}));
vi.mock('@/src/services/firestoreMappers', () => ({
  mapPlatformAdminDoc: (d: { id: string; email: string }) => ({ id: d.id, email: d.email }),
  mapMembershipDoc: (d: { id: string }) => ({ workspaceId: d.id }),
  mapWorkspaceDoc: (id: string, data: { name: string }) => ({ id, name: data.name }),
  mapWorkspaceInviteDoc: (d: { id: string; workspaceId: string; status: string }) => d,
  mapCloudErrorLogDoc: (d: { id: string }, wsId: string) => ({ id: d.id, workspaceId: wsId }),
}));

describe('workspaceSubscriptions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('ordena platformAdmins e workspaces e filtra convites pendentes por empresa', () => {
    mocks.onSnapshot
      .mockImplementationOnce((_q, onNext) => {
        onNext({ docs: [{ id: '2', email: 'z@x.com' }, { id: '1', email: 'a@x.com' }] });
        return vi.fn();
      })
      .mockImplementationOnce((_q, onNext) => {
        onNext({ docs: [{ id: 'ws1' }] });
        return vi.fn();
      })
      .mockImplementationOnce((_q, onNext) => {
        onNext({ docs: [{ id: 'w2', data: () => ({ name: 'Zeta' }) }, { id: 'w1', data: () => ({ name: 'Alfa' }) }] });
        return vi.fn();
      })
      .mockImplementationOnce((_q, onNext) => {
        onNext({ docs: [{ id: 'i1', workspaceId: 'ws1', status: 'pending' }, { id: 'i2', workspaceId: 'ws1', status: 'accepted' }] });
        return vi.fn();
      })
      .mockImplementationOnce((_q, onNext) => {
        onNext({
          docs: [
            { id: 's1', workspaceId: 'ws1', status: 'pending' },
            { id: 's2', workspaceId: 'ws2', status: 'pending' },
            { id: 's3', workspaceId: 'ws1', status: 'revoked' },
          ],
        });
        return vi.fn();
      })
      .mockImplementationOnce((_q, onNext) => {
        onNext({ docs: [{ id: 'err1' }] });
        return vi.fn();
      });

    const onAdmins = vi.fn();
    const onMemberships = vi.fn();
    const onWorkspaces = vi.fn();
    const onPending = vi.fn();
    const onSent = vi.fn();
    const onLogs = vi.fn();

    subscribePlatformAdmins('a@x.com', true, onAdmins, vi.fn());
    subscribeUserMemberships('u1', onMemberships, vi.fn());
    subscribeAllWorkspaces(onWorkspaces, vi.fn());
    subscribePendingInvites('u@x.com', onPending, vi.fn());
    subscribeSentInvites('ws1', 'u1', false, onSent, vi.fn());
    subscribeCloudErrorLogs('ws1', onLogs, vi.fn());

    expect(onAdmins.mock.calls[0][0].map((a: { id: string }) => a.id)).toEqual(['1', '2']);
    expect(onMemberships).toHaveBeenCalledWith([{ workspaceId: 'ws1' }]);
    expect(onWorkspaces.mock.calls[0][0].map((w: { id: string }) => w.id)).toEqual(['w1', 'w2']);
    expect(onPending.mock.calls[0][0].map((i: { id: string }) => i.id)).toEqual(['i1']);
    expect(onSent.mock.calls[0][0].map((i: { id: string }) => i.id)).toEqual(['s1']);
    expect(onLogs).toHaveBeenCalledWith([{ id: 'err1', workspaceId: 'ws1' }]);
    expect(mocks.where).toHaveBeenCalledWith('invitedByUid', '==', 'u1');
  });
});
