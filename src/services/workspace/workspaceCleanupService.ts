/**
 * Limpeza em lote de logs em nuvem e exclusão em cascata de uma empresa e suas subcoleções.
 */
import { collection, deleteDoc, doc, getDoc, getDocs, limit, query, where, writeBatch } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '@/src/services/firebase';
import { saveWorkspaceLogo as cacheWorkspaceLogoLocally } from '@/src/services/logoService';

const WORKSPACE_SUBCOLLECTIONS = [
  'saleItems', 'sales', 'payments', 'kitItems', 'recipeItems',
  'ingredientPriceHistory', 'ingredients', 'customUnits', 'categories',
  'paymentMethods', 'customers', 'products', 'branding', 'errorLogs', 'members',
] as const;

export async function deleteWorkspaceCascadeRecord(workspaceId: string): Promise<void> {
  try {
    const memberUids = new Set<string>();
    const wsRef = doc(db, 'workspaces', workspaceId);
    const wsSnap = await getDoc(wsRef);
    const ownerId = wsSnap.exists() ? wsSnap.data()?.ownerId : undefined;
    if (typeof ownerId === 'string' && ownerId) memberUids.add(ownerId);

    for (const sub of WORKSPACE_SUBCOLLECTIONS) {
      while (true) {
        const snap = await getDocs(query(collection(db, 'workspaces', workspaceId, sub), limit(400)));
        if (snap.empty) break;
        const batch = writeBatch(db);
        for (const itemDoc of snap.docs) {
          if (sub === 'members') memberUids.add(itemDoc.id);
          batch.delete(itemDoc.ref);
        }
        await batch.commit();
        if (snap.docs.length < 400) break;
      }
    }

    while (true) {
      const invitesSnap = await getDocs(query(collection(db, 'workspaceInvites'), where('workspaceId', '==', workspaceId), limit(400)));
      if (invitesSnap.empty) break;
      const batch = writeBatch(db);
      for (const inviteDoc of invitesSnap.docs) batch.delete(inviteDoc.ref);
      await batch.commit();
      if (invitesSnap.docs.length < 400) break;
    }

    const uidList = Array.from(memberUids);
    for (let i = 0; i < uidList.length; i += 400) {
      const batch = writeBatch(db);
      for (const memberUid of uidList.slice(i, i + 400)) {
        batch.delete(doc(db, 'users', memberUid, 'memberships', workspaceId));
      }
      await batch.commit();
    }

    if (wsSnap.exists()) await deleteDoc(wsRef);
    cacheWorkspaceLogoLocally(workspaceId, null);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `workspaces/${workspaceId}`);
  }
}

export async function clearCloudErrorLogsRecords(workspaceId: string): Promise<void> {
  try {
    while (true) {
      const snap = await getDocs(query(collection(db, 'workspaces', workspaceId, 'errorLogs'), limit(400)));
      if (snap.empty) break;
      const batch = writeBatch(db);
      for (const logDoc of snap.docs) batch.delete(logDoc.ref);
      await batch.commit();
      if (snap.docs.length < 400) break;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `workspaces/${workspaceId}/errorLogs`);
  }
}
