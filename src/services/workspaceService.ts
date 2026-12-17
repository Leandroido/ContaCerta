import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { createFirestoreError, db, handleFirestoreError, OperationType } from '@/src/services/firebase';
import {
  mapCloudErrorLogDoc,
  mapMembershipDoc,
  mapPlatformAdminDoc,
  mapWorkspaceDoc,
  mapWorkspaceInviteDoc,
  mapWorkspaceMemberDoc,
} from '@/src/services/firestoreMappers';
import {
  getWorkspaceLogo,
  isValidLogoDataUrl,
  saveWorkspaceLogo as cacheWorkspaceLogoLocally,
} from '@/src/services/logoService';
import type {
  AppErrorLogEntry,
  PlatformAdmin,
  PlatformAdminInput,
  UserMembership,
  Workspace,
  WorkspaceInvite,
  WorkspaceMember,
  WorkspaceRole,
} from '@/src/types/ledger';
import {
  BLUEPRINT_LIMITS,
  DEFAULT_BASIC_UNITS,
  DEFAULT_CATEGORY_NAMES,
  DEFAULT_PAYMENT_METHODS,
  validateInviteEmail,
  validatePlatformAdminInput,
} from '@/src/utils/ledger';

const ACTIVE_WS_KEY_PREFIX = 'contacerta_active_ws_';

export function getSavedActiveWorkspaceId(uid: string): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return localStorage.getItem(`${ACTIVE_WS_KEY_PREFIX}${uid}`);
  } catch {
    return null;
  }
}

export function saveActiveWorkspaceId(uid: string, workspaceId: string): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(`${ACTIVE_WS_KEY_PREFIX}${uid}`, workspaceId);
  } catch {
    // Ignore storage errors
  }
}

export function clearSavedActiveWorkspaceId(uid: string): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(`${ACTIVE_WS_KEY_PREFIX}${uid}`);
  } catch {
    // Ignore storage errors
  }
}

export function subscribePlatformAdmins(
  userEmailLower: string,
  isBaseMaster: boolean,
  onData: (admins: PlatformAdmin[]) => void,
  onErrorFallback: () => void
): () => void {
  const q = isBaseMaster
    ? query(collection(db, 'platformAdmins'), limit(50))
    : query(collection(db, 'platformAdmins'), where('email', '==', userEmailLower), limit(5));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map(mapPlatformAdminDoc)
        .sort((a, b) => a.email.localeCompare(b.email, 'pt-BR'));
      onData(list);
    },
    onErrorFallback
  );
}

export function subscribeUserMemberships(
  uid: string,
  onData: (memberships: UserMembership[]) => void,
  onError: (err: Error) => void
): () => void {
  const path = `users/${uid}/memberships`;
  const q = query(collection(db, 'users', uid, 'memberships'), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map(mapMembershipDoc));
    },
    (err) => {
      onError(createFirestoreError(err, OperationType.LIST, path));
    }
  );
}

export function subscribeAllWorkspaces(
  onData: (workspaces: Workspace[]) => void,
  onError: (err: Error) => void
): () => void {
  const q = query(collection(db, 'workspaces'), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => mapWorkspaceDoc(d.id, d.data()));
      list.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
      onData(list);
    },
    (err) => {
      onError(createFirestoreError(err, OperationType.LIST, 'workspaces'));
    }
  );
}

export function subscribePendingInvites(
  userEmailLower: string,
  onData: (invites: WorkspaceInvite[]) => void,
  onError: (err: Error) => void
): () => void {
  const q = query(
    collection(db, 'workspaceInvites'),
    where('invitedEmail', '==', userEmailLower),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map(mapWorkspaceInviteDoc).filter((inv) => inv.status === 'pending');
      onData(list);
    },
    (err) => {
      onError(createFirestoreError(err, OperationType.LIST, 'workspaceInvites'));
    }
  );
}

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
    (snap) => {
      if (!snap.exists()) {
        callbacks.onWorkspace(null);
        return;
      }
      callbacks.onWorkspace(mapWorkspaceDoc(snap.id, snap.data()));
    },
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
    (err) =>
      callbacks.onError(createFirestoreError(err, OperationType.LIST, `workspaces/${workspaceId}/members`))
  );

  const logoDocRef = doc(db, 'workspaces', workspaceId, 'branding', 'logo');
  const unsubBranding = onSnapshot(
    logoDocRef,
    (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        const cloudUrl =
          typeof data.logoDataUrl === 'string' && data.logoDataUrl.length > 0 ? data.logoDataUrl : null;
        cacheWorkspaceLogoLocally(workspaceId, cloudUrl);
        callbacks.onLogo(cloudUrl, false);
        return;
      }
      const localCachedLogo = getWorkspaceLogo(workspaceId);
      callbacks.onLogo(localCachedLogo, true);
    },
    (err) =>
      callbacks.onError(
        createFirestoreError(err, OperationType.GET, `workspaces/${workspaceId}/branding/logo`)
      )
  );

  return () => {
    unsubWs();
    unsubMembers();
    unsubBranding();
  };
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
    (snap) => {
      const list = snap.docs
        .map(mapWorkspaceInviteDoc)
        .filter((inv) => inv.workspaceId === workspaceId && inv.status === 'pending');
      onData(list);
    },
    (err) => {
      onError(createFirestoreError(err, OperationType.LIST, 'workspaceInvites'));
    }
  );
}

export function subscribeCloudErrorLogs(
  workspaceId: string,
  onData: (logs: AppErrorLogEntry[]) => void,
  onError: (err: Error) => void
): () => void {
  const q = query(
    collection(db, 'workspaces', workspaceId, 'errorLogs'),
    orderBy('createdAt', 'desc'),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => mapCloudErrorLogDoc(d, workspaceId)));
    },
    (err) => {
      onError(createFirestoreError(err, OperationType.LIST, `workspaces/${workspaceId}/errorLogs`));
    }
  );
}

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
    ownerId: params.uid,
    name: trimmed,
    pixKey: trimmedPix,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'workspaces', wsRef.id, 'members', params.uid), {
    workspaceId: wsRef.id,
    uid: params.uid,
    email: params.userEmailLower || 'master@conta.local',
    displayName: (params.displayName ?? 'Proprietário').slice(0, 120),
    role: 'admin',
    inviteId: '',
    joinedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'users', params.uid, 'memberships', wsRef.id), {
    workspaceId: wsRef.id,
    workspaceName: trimmed,
    role: 'admin',
    joinedAt: serverTimestamp(),
  });

  for (const categoryName of DEFAULT_CATEGORY_NAMES) {
    const catRef = doc(collection(db, 'workspaces', wsRef.id, 'categories'));
    batch.set(catRef, {
      ownerId: params.uid,
      name: categoryName,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  for (const method of DEFAULT_PAYMENT_METHODS) {
    const methodRef = doc(collection(db, 'workspaces', wsRef.id, 'paymentMethods'));
    batch.set(methodRef, {
      ownerId: params.uid,
      code: method.code,
      label: method.label,
      active: method.active,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  for (const basicUnit of DEFAULT_BASIC_UNITS) {
    const unitRef = doc(collection(db, 'workspaces', wsRef.id, 'customUnits'));
    batch.set(unitRef, {
      ownerId: params.uid,
      code: basicUnit.code,
      label: basicUnit.label,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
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
      name: trimmedName,
      pixKey: trimmedPix,
      updatedAt: serverTimestamp(),
    });
    if (params.hasOwnMembership) {
      batch.update(doc(db, 'users', params.uid, 'memberships', params.workspaceId), {
        workspaceId: params.workspaceId,
        workspaceName: trimmedName,
        role: params.activeRole,
        joinedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `workspaces/${params.workspaceId}`);
  }
}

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
      await updateDoc(logoRef, {
        logoDataUrl: dataUrl,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(logoRef, {
        ownerId: uid,
        logoDataUrl: dataUrl,
        updatedAt: serverTimestamp(),
      });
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
  const logoRef = doc(db, 'workspaces', workspaceId, 'branding', 'logo');
  await setDoc(logoRef, {
    ownerId: uid,
    logoDataUrl: localLogo,
    updatedAt: serverTimestamp(),
  });
}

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

  if (emailCheck.normalized === params.userEmailLower) {
    throw new Error('Você já faz parte desta empresa.');
  }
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
      workspaceId: params.workspace.id,
      workspaceName: params.workspace.name,
      invitedEmail: emailCheck.normalized,
      role: params.role,
      invitedByUid: params.uid,
      invitedByEmail: params.userEmailLower,
      status: 'pending',
      createdAt: serverTimestamp(),
    });
    await batch.commit();
    return {
      id: inviteRef.id,
      workspaceId: params.workspace.id,
      workspaceName: params.workspace.name,
      invitedEmail: emailCheck.normalized,
      role: params.role,
      invitedByUid: params.uid,
      invitedByEmail: params.userEmailLower,
      status: 'pending',
      createdAtMs: Date.now(),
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
    workspaceId: params.invite.workspaceId,
    uid: params.uid,
    email: params.userEmailLower,
    displayName: (params.displayName ?? params.userEmailLower).slice(0, 120),
    role: params.invite.role,
    inviteId: params.invite.id,
    joinedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'users', params.uid, 'memberships', params.invite.workspaceId), {
    workspaceId: params.invite.workspaceId,
    workspaceName: params.invite.workspaceName,
    role: params.invite.role,
    joinedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'workspaceInvites', params.invite.id), {
    status: 'accepted',
  });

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

export async function deleteWorkspaceCascadeRecord(workspaceId: string): Promise<void> {
  try {
    const memberUids = new Set<string>();
    const wsRef = doc(db, 'workspaces', workspaceId);
    const wsSnap = await getDoc(wsRef);
    if (wsSnap.exists()) {
      const ownerId = wsSnap.data()?.ownerId;
      if (typeof ownerId === 'string' && ownerId) {
        memberUids.add(ownerId);
      }
    }

    const subcollections = [
      'saleItems',
      'sales',
      'payments',
      'kitItems',
      'recipeItems',
      'ingredientPriceHistory',
      'ingredients',
      'customUnits',
      'categories',
      'paymentMethods',
      'customers',
      'products',
      'branding',
      'errorLogs',
      'members',
    ] as const;
    for (const sub of subcollections) {
      while (true) {
        const snap = await getDocs(query(collection(db, 'workspaces', workspaceId, sub), limit(400)));
        if (snap.empty) break;
        const batch = writeBatch(db);
        for (const itemDoc of snap.docs) {
          if (sub === 'members') {
            memberUids.add(itemDoc.id);
          }
          batch.delete(itemDoc.ref);
        }
        await batch.commit();
        if (snap.docs.length < 400) break;
      }
    }

    while (true) {
      const invitesSnap = await getDocs(
        query(collection(db, 'workspaceInvites'), where('workspaceId', '==', workspaceId), limit(400))
      );
      if (invitesSnap.empty) break;
      const batch = writeBatch(db);
      for (const inviteDoc of invitesSnap.docs) {
        batch.delete(inviteDoc.ref);
      }
      await batch.commit();
      if (invitesSnap.docs.length < 400) break;
    }

    const uidList = Array.from(memberUids);
    for (let i = 0; i < uidList.length; i += 400) {
      const chunk = uidList.slice(i, i + 400);
      const batch = writeBatch(db);
      for (const memberUid of chunk) {
        batch.delete(doc(db, 'users', memberUid, 'memberships', workspaceId));
      }
      await batch.commit();
    }

    if (wsSnap.exists()) {
      await deleteDoc(wsRef);
    }

    cacheWorkspaceLogoLocally(workspaceId, null);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `workspaces/${workspaceId}`);
  }
}

export async function clearCloudErrorLogsRecords(workspaceId: string): Promise<void> {
  try {
    while (true) {
      const snap = await getDocs(
        query(collection(db, 'workspaces', workspaceId, 'errorLogs'), limit(400))
      );
      if (snap.empty) break;
      const batch = writeBatch(db);
      for (const logDoc of snap.docs) {
        batch.delete(logDoc.ref);
      }
      await batch.commit();
      if (snap.docs.length < 400) break;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `workspaces/${workspaceId}/errorLogs`);
  }
}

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
  const docId = emailToPlatformAdminDocId(check.sanitized.email);
  const ref = doc(db, 'platformAdmins', docId);
  try {
    await setDoc(ref, {
      ownerId: uid,
      email: check.sanitized.email,
      label: check.sanitized.label,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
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
      const existingOwnerId =
        ownerUid || platformAdmins.find((admin) => admin.id === adminId)?.ownerId || '';
      const batch = writeBatch(db);
      batch.set(doc(db, 'platformAdmins', nextDocId), {
        ownerId: existingOwnerId,
        email: check.sanitized.email,
        label: check.sanitized.label,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.delete(doc(db, 'platformAdmins', adminId));
      await batch.commit();
      return;
    }

    await updateDoc(doc(db, 'platformAdmins', adminId), {
      email: check.sanitized.email,
      label: check.sanitized.label,
      updatedAt: serverTimestamp(),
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
