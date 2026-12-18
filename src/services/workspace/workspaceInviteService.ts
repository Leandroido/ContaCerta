/**
 * Criação, aceite atômico e exclusão de convites de acesso às empresas.
 */
import { collection, deleteDoc, doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '@/src/services/firebase';
import type { Workspace, WorkspaceInvite, WorkspaceMember, WorkspaceRole } from '@/src/types/ledger';
import { validateInviteEmail } from '@/src/utils/ledger';

export async function createWorkspaceInviteRecord(params: {
  uid: string;
  userEmailLower: string;
  workspace: Workspace;
  rawEmail: string;
  role: Exclude<WorkspaceRole, 'admin'>;
  members: WorkspaceMember[];
  sentInvites: WorkspaceInvite[];
}): Promise<WorkspaceInvite> {
  const emailCheck = validateInviteEmail(params.rawEmail);
  if (!emailCheck.valid) throw new Error(emailCheck.error ?? 'E-mail inválido.');
  if (emailCheck.normalized === params.userEmailLower) throw new Error('Você já faz parte desta empresa.');
  if (params.members.some((m) => m.email.toLowerCase() === emailCheck.normalized)) {
    throw new Error('Este e-mail já pertence à equipe.');
  }
  if (params.sentInvites.some((i) => i.invitedEmail === emailCheck.normalized)) {
    throw new Error('Já existe um convite pendente para este e-mail.');
  }

  const inviteRef = doc(collection(db, 'workspaceInvites'));
  try {
    const batch = writeBatch(db);
    batch.set(inviteRef, {
      workspaceId: params.workspace.id, workspaceName: params.workspace.name,
      invitedEmail: emailCheck.normalized, role: params.role,
      invitedByUid: params.uid, invitedByEmail: params.userEmailLower,
      status: 'pending', createdAt: serverTimestamp(),
    });
    await batch.commit();
    return {
      id: inviteRef.id, workspaceId: params.workspace.id, workspaceName: params.workspace.name,
      invitedEmail: emailCheck.normalized, role: params.role,
      invitedByUid: params.uid, invitedByEmail: params.userEmailLower,
      status: 'pending', createdAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `workspaceInvites/${inviteRef.id}`);
  }
}

export async function acceptWorkspaceInviteRecord(params: {
  uid: string;
  userEmailLower: string;
  displayName: string | null | undefined;
  invite: WorkspaceInvite;
}): Promise<void> {
  const batch = writeBatch(db);
  batch.set(doc(db, 'workspaces', params.invite.workspaceId, 'members', params.uid), {
    workspaceId: params.invite.workspaceId, uid: params.uid, email: params.userEmailLower,
    displayName: (params.displayName ?? params.userEmailLower).slice(0, 120),
    role: params.invite.role, inviteId: params.invite.id, joinedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'users', params.uid, 'memberships', params.invite.workspaceId), {
    workspaceId: params.invite.workspaceId, workspaceName: params.invite.workspaceName,
    role: params.invite.role, joinedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'workspaceInvites', params.invite.id), { status: 'accepted' });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `workspaceInvites/${params.invite.id}`);
  }
}

export async function deleteWorkspaceInviteRecord(inviteId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'workspaceInvites', inviteId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `workspaceInvites/${inviteId}`);
  }
}
