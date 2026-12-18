/**
 * Persistência em nuvem e sincronização local do logotipo da empresa.
 */
import { deleteDoc, doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '@/src/services/firebase';
import {
  isValidLogoDataUrl,
  saveWorkspaceLogo as cacheWorkspaceLogoLocally,
} from '@/src/services/logoService';

export async function saveCloudWorkspaceLogo(
  uid: string,
  workspaceId: string,
  dataUrl: string | null
): Promise<void> {
  if (dataUrl !== null && !isValidLogoDataUrl(dataUrl)) {
    throw new Error('Formato ou tamanho de logotipo inválido para salvar na nuvem.');
  }

  const logoRef = doc(db, 'workspaces', workspaceId, 'branding', 'logo');
  try {
    if (dataUrl === null) {
      await deleteDoc(logoRef);
      cacheWorkspaceLogoLocally(workspaceId, null);
      return;
    }

    const existingSnap = await getDoc(logoRef);
    if (existingSnap.exists()) {
      await updateDoc(logoRef, { logoDataUrl: dataUrl, updatedAt: serverTimestamp() });
    } else {
      await setDoc(logoRef, { ownerId: uid, logoDataUrl: dataUrl, updatedAt: serverTimestamp() });
    }
    cacheWorkspaceLogoLocally(workspaceId, dataUrl);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `workspaces/${workspaceId}/branding/logo`);
  }
}

export async function migrateLocalLogoToCloud(
  uid: string,
  workspaceId: string,
  localLogo: string
): Promise<void> {
  await setDoc(doc(db, 'workspaces', workspaceId, 'branding', 'logo'), {
    ownerId: uid,
    logoDataUrl: localLogo,
    updatedAt: serverTimestamp(),
  });
}
