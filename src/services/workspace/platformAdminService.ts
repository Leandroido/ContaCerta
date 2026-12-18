/**
 * Gerenciamento de administradores Master na coleção global `/platformAdmins`.
 */
import { deleteDoc, doc, serverTimestamp, setDoc, updateDoc, writeBatch } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '@/src/services/firebase';
import type { PlatformAdmin, PlatformAdminInput } from '@/src/types/ledger';
import { BLUEPRINT_LIMITS, validatePlatformAdminInput } from '@/src/utils/ledger';

/** Converte um e-mail normalizado em um ID de documento determinístico compatível com as regras do Firestore. */
export function emailToPlatformAdminDocId(email: string): string {
  return email
    .trim()
    .toLowerCase()
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, BLUEPRINT_LIMITS.ID_MAX);
}

export async function createPlatformAdminRecord(
  uid: string,
  input: PlatformAdminInput,
  platformAdmins: PlatformAdmin[]
): Promise<void> {
  const check = validatePlatformAdminInput(input, platformAdmins);
  if (!check.valid) throw new Error(check.errors[0]);
  const ref = doc(db, 'platformAdmins', emailToPlatformAdminDocId(check.sanitized.email));
  try {
    await setDoc(ref, {
      ownerId: uid, email: check.sanitized.email, label: check.sanitized.label,
      createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `platformAdmins/${ref.id}`);
  }
}

export async function updatePlatformAdminRecord(
  adminId: string,
  input: PlatformAdminInput,
  platformAdmins: PlatformAdmin[],
  ownerUid?: string
): Promise<void> {
  const check = validatePlatformAdminInput(input, platformAdmins, adminId);
  if (!check.valid) throw new Error(check.errors[0]);
  const nextDocId = emailToPlatformAdminDocId(check.sanitized.email);
  try {
    if (adminId !== nextDocId) {
      const existingOwnerId = ownerUid || platformAdmins.find((a) => a.id === adminId)?.ownerId || '';
      const batch = writeBatch(db);
      batch.set(doc(db, 'platformAdmins', nextDocId), {
        ownerId: existingOwnerId, email: check.sanitized.email, label: check.sanitized.label,
        createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
      });
      batch.delete(doc(db, 'platformAdmins', adminId));
      await batch.commit();
      return;
    }

    await updateDoc(doc(db, 'platformAdmins', adminId), {
      email: check.sanitized.email, label: check.sanitized.label, updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `platformAdmins/${adminId}`);
  }
}

export async function deletePlatformAdminRecord(adminId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'platformAdmins', adminId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `platformAdmins/${adminId}`);
  }
}
