/**
 * Atualização de papel e remoção de membros da equipe de uma empresa.
 */
import { doc, updateDoc, writeBatch } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '@/src/services/firebase';
import type { WorkspaceRole } from '@/src/types/ledger';

export async function updateWorkspaceMemberRoleRecord(
  workspaceId: string,
  memberUid: string,
  role: WorkspaceRole,
  displayName: string
): Promise<void> {
  try {
    await updateDoc(doc(db, 'workspaces', workspaceId, 'members', memberUid), {
      role,
      displayName,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `workspaces/${workspaceId}/members/${memberUid}`);
  }
}

export async function removeWorkspaceMemberRecord(
  workspaceId: string,
  memberUid: string
): Promise<void> {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'workspaces', workspaceId, 'members', memberUid));
  batch.delete(doc(db, 'users', memberUid, 'memberships', workspaceId));
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `workspaces/${workspaceId}/members/${memberUid}`);
  }
}
