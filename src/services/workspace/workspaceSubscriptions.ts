/**
 * Assinaturas em tempo real (`onSnapshot`) de empresas, convites, administradores Master e logs em nuvem.
 */
import { collection, limit, onSnapshot, orderBy, query, where } from 'firebase/firestore';
import { createFirestoreError, db, OperationType } from '@/src/services/firebase';
import {
  mapCloudErrorLogDoc,
  mapMembershipDoc,
  mapPlatformAdminDoc,
  mapWorkspaceDoc,
  mapWorkspaceInviteDoc,
} from '@/src/services/firestoreMappers';
import type {
  AppErrorLogEntry,
  PlatformAdmin,
  UserMembership,
  Workspace,
  WorkspaceInvite,
} from '@/src/types/ledger';

export function subscribePlatformAdmins(
  userEmailLower: string, isBaseMaster: boolean, onData: (admins: PlatformAdmin[]) => void, onErrorFallback: () => void
): () => void {
  const q = isBaseMaster
    ? query(collection(db, 'platformAdmins'), limit(50))
    : query(collection(db, 'platformAdmins'), where('email', '==', userEmailLower), limit(5));
  return onSnapshot(q, (snap) => onData(snap.docs.map(mapPlatformAdminDoc).sort((a, b) => a.email.localeCompare(b.email, 'pt-BR'))), onErrorFallback);
}

export function subscribeUserMemberships(uid: string, onData: (memberships: UserMembership[]) => void, onError: (err: Error) => void): () => void {
  const path = `users/${uid}/memberships`;
  return onSnapshot(
    query(collection(db, 'users', uid, 'memberships'), limit(50)),
    (snap) => onData(snap.docs.map(mapMembershipDoc)),
    (err) => onError(createFirestoreError(err, OperationType.LIST, path))
  );
}

export function subscribeAllWorkspaces(
  onData: (workspaces: Workspace[]) => void,
  onError: (err: Error) => void
): () => void {
  return onSnapshot(
    query(collection(db, 'workspaces'), limit(50)),
    (snap) => {
      const list = snap.docs.map((d) => mapWorkspaceDoc(d.id, d.data()));
      list.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
      onData(list);
    },
    (err) => onError(createFirestoreError(err, OperationType.LIST, 'workspaces'))
  );
}

export function subscribePendingInvites(
  userEmailLower: string,
  onData: (invites: WorkspaceInvite[]) => void,
  onError: (err: Error) => void
): () => void {
  return onSnapshot(
    query(collection(db, 'workspaceInvites'), where('invitedEmail', '==', userEmailLower), limit(50)),
    (snap) => onData(snap.docs.map(mapWorkspaceInviteDoc).filter((inv) => inv.status === 'pending')),
    (err) => onError(createFirestoreError(err, OperationType.LIST, 'workspaceInvites'))
  );
}

export function subscribeSentInvites(
  workspaceId: string,
  uid: string,
  isMaster: boolean,
  onData: (invites: WorkspaceInvite[]) => void,
  onError: (err: Error) => void
): () => void {
  const q = isMaster
    ? query(collection(db, 'workspaceInvites'), where('workspaceId', '==', workspaceId), limit(100))
    : query(collection(db, 'workspaceInvites'), where('invitedByUid', '==', uid), limit(100));
  return onSnapshot(
    q,
    (snap) => onData(snap.docs.map(mapWorkspaceInviteDoc).filter((inv) => inv.workspaceId === workspaceId && inv.status === 'pending')),
    (err) => onError(createFirestoreError(err, OperationType.LIST, 'workspaceInvites'))
  );
}

export function subscribeCloudErrorLogs(
  workspaceId: string,
  onData: (logs: AppErrorLogEntry[]) => void,
  onError: (err: Error) => void
): () => void {
  return onSnapshot(
    query(collection(db, 'workspaces', workspaceId, 'errorLogs'), orderBy('createdAt', 'desc'), limit(50)),
    (snap) => onData(snap.docs.map((d) => mapCloudErrorLogDoc(d, workspaceId))),
    (err) => onError(createFirestoreError(err, OperationType.LIST, `workspaces/${workspaceId}/errorLogs`))
  );
}
