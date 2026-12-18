import type { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/src/services/mappers/firestoreBatchHelpers', () => ({
  timestampToMs: () => 1000,
}));

import {
  mapCloudErrorLogDoc,
  mapMembershipDoc,
  mapPlatformAdminDoc,
  mapWorkspaceDoc,
  mapWorkspaceInviteDoc,
  mapWorkspaceMemberDoc,
} from '@/src/services/mappers/workspaceDocMappers';

const snap = (id: string, data: Record<string, unknown>) =>
  ({ id, data: () => data }) as unknown as QueryDocumentSnapshot<DocumentData>;

describe('workspaceDocMappers', () => {
  it('mapeia documentos de workspace, equipe, convites, admins e logs de erro', () => {
    expect(mapPlatformAdminDoc(snap('pa1', { email: ' ADMIN@X.COM ', label: 'Sócio' })).email).toBe('admin@x.com');
    expect(mapMembershipDoc(snap('ws1', { workspaceName: 'Loja', role: 'admin' })).workspaceId).toBe('ws1');
    expect(mapWorkspaceDoc('ws1', { name: 'Doceria', pixKey: 'pix' }).name).toBe('Doceria');
    expect(mapWorkspaceMemberDoc(snap('u1', { email: 'a@b.com', role: 'operator' }), 'ws1').workspaceId).toBe('ws1');
    expect(mapWorkspaceInviteDoc(snap('i1', { role: 'viewer', status: 'accepted' })).status).toBe('accepted');
    expect(mapCloudErrorLogDoc(snap('e1', { message: 'Falha' }), 'ws1').origin).toBe('cloud');
  });
});
