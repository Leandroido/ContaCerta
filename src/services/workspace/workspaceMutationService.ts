/**
 * Criação e atualização cadastral de empresas no Firestore (incluindo seed inicial de catálogos).
 */
import { collection, doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '@/src/services/firebase';
import type { WorkspaceRole } from '@/src/types/ledger';
import {
  BLUEPRINT_LIMITS,
  DEFAULT_BASIC_UNITS,
  DEFAULT_CATEGORY_NAMES,
  DEFAULT_PAYMENT_METHODS,
} from '@/src/utils/ledger';

export async function createWorkspaceRecord(params: {
  uid: string;
  userEmailLower: string;
  displayName: string | null | undefined;
  rawName: string;
  rawPixKey?: string;
}): Promise<string> {
  const trimmed = params.rawName.trim().slice(0, BLUEPRINT_LIMITS.WORKSPACE_NAME_MAX);
  const trimmedPix = (params.rawPixKey ?? '').trim().slice(0, BLUEPRINT_LIMITS.WORKSPACE_PIX_KEY_MAX);
  if (!trimmed) throw new Error('Informe um nome válido para a empresa.');

  const wsRef = doc(collection(db, 'workspaces'));
  const batch = writeBatch(db);
  batch.set(wsRef, {
    ownerId: params.uid, name: trimmed, pixKey: trimmedPix,
    createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'workspaces', wsRef.id, 'members', params.uid), {
    workspaceId: wsRef.id, uid: params.uid, email: params.userEmailLower || 'master@conta.local',
    displayName: (params.displayName ?? 'Proprietário').slice(0, 120), role: 'admin',
    inviteId: '', joinedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'users', params.uid, 'memberships', wsRef.id), {
    workspaceId: wsRef.id, workspaceName: trimmed, role: 'admin', joinedAt: serverTimestamp(),
  });

  for (const name of DEFAULT_CATEGORY_NAMES) {
    batch.set(doc(collection(db, 'workspaces', wsRef.id, 'categories')), {
      ownerId: params.uid, name, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
    });
  }
  for (const method of DEFAULT_PAYMENT_METHODS) {
    batch.set(doc(collection(db, 'workspaces', wsRef.id, 'paymentMethods')), {
      ownerId: params.uid, code: method.code, label: method.label, active: method.active,
      createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
    });
  }
  for (const basicUnit of DEFAULT_BASIC_UNITS) {
    batch.set(doc(collection(db, 'workspaces', wsRef.id, 'customUnits')), {
      ownerId: params.uid, code: basicUnit.code, label: basicUnit.label,
      createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
    return wsRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `workspaces/${wsRef.id}`);
  }
}

export async function updateWorkspaceDetailsRecord(params: {
  uid: string;
  workspaceId: string;
  nextName: string;
  nextPixKey: string;
  hasOwnMembership: boolean;
  activeRole: WorkspaceRole;
}): Promise<void> {
  const trimmedName = params.nextName.trim().slice(0, BLUEPRINT_LIMITS.WORKSPACE_NAME_MAX);
  const trimmedPix = params.nextPixKey.trim().slice(0, BLUEPRINT_LIMITS.WORKSPACE_PIX_KEY_MAX);
  if (!trimmedName) throw new Error('Informe um nome válido para a empresa.');

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'workspaces', params.workspaceId), {
      name: trimmedName, pixKey: trimmedPix, updatedAt: serverTimestamp(),
    });
    if (params.hasOwnMembership) {
      batch.update(doc(db, 'users', params.uid, 'memberships', params.workspaceId), {
        workspaceId: params.workspaceId, workspaceName: trimmedName,
        role: params.activeRole, joinedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `workspaces/${params.workspaceId}`);
  }
}
