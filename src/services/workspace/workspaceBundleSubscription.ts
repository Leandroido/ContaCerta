/**
 * Assinatura combinada em tempo real do documento da empresa ativa, membros e logotipo.
 */
import { collection, doc, limit, onSnapshot, query } from 'firebase/firestore';
import { createFirestoreError, db, OperationType } from '@/src/services/firebase';
import { mapWorkspaceDoc, mapWorkspaceMemberDoc } from '@/src/services/firestoreMappers';
import {
  getWorkspaceLogo,
  saveWorkspaceLogo as cacheWorkspaceLogoLocally,
} from '@/src/services/logoService';
import type { Workspace, WorkspaceMember } from '@/src/types/ledger';

export function subscribeActiveWorkspaceBundle(
  workspaceId: string,
  callbacks: {
    onWorkspace: (ws: Workspace | null) => void;
    onMembers: (members: WorkspaceMember[]) => void;
    onLogo: (logoUrl: string | null, missingCloudLogo: boolean) => void;
    onError: (err: Error) => void;
  }
): () => void {
  const unsubWs = onSnapshot(
    doc(db, 'workspaces', workspaceId),
    (snap) => callbacks.onWorkspace(snap.exists() ? mapWorkspaceDoc(snap.id, snap.data()) : null),
    (err) => callbacks.onError(createFirestoreError(err, OperationType.GET, `workspaces/${workspaceId}`))
  );

  const unsubMembers = onSnapshot(
    query(collection(db, 'workspaces', workspaceId, 'members'), limit(100)),
    (snap) => {
      const list = snap.docs.map((d) => mapWorkspaceMemberDoc(d, workspaceId));
      list.sort((a, b) => {
        if (a.role === 'admin' && b.role !== 'admin') return -1;
        if (a.role !== 'admin' && b.role === 'admin') return 1;
        return a.email.localeCompare(b.email);
      });
      callbacks.onMembers(list);
    },
    (err) => callbacks.onError(createFirestoreError(err, OperationType.LIST, `workspaces/${workspaceId}/members`))
  );

  const unsubBranding = onSnapshot(
    doc(db, 'workspaces', workspaceId, 'branding', 'logo'),
    (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        const cloudUrl = typeof data.logoDataUrl === 'string' && data.logoDataUrl.length > 0 ? data.logoDataUrl : null;
        cacheWorkspaceLogoLocally(workspaceId, cloudUrl);
        callbacks.onLogo(cloudUrl, false);
        return;
      }
      callbacks.onLogo(getWorkspaceLogo(workspaceId), true);
    },
    (err) => callbacks.onError(createFirestoreError(err, OperationType.GET, `workspaces/${workspaceId}/branding/logo`))
  );

  return () => {
    unsubWs();
    unsubMembers();
    unsubBranding();
  };
}
