import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { useAuth } from '@/src/context/AuthContext';
import { setErrorLogContext } from '@/src/lib/errorLog';
import { createFirestoreError, db, handleFirestoreError, OperationType } from '@/src/lib/firebase';
import {
  BLUEPRINT_LIMITS,
  DEFAULT_BASIC_UNITS,
  DEFAULT_CATEGORY_NAMES,
  DEFAULT_PAYMENT_METHODS,
  isMasterEmail,
  validateInviteEmail,
  validatePlatformAdminInput,
} from '@/src/lib/ledger';
import {
  getWorkspaceLogo,
  isValidLogoDataUrl,
  saveWorkspaceLogo as cacheWorkspaceLogoLocally,
} from '@/src/lib/workspaceLogo';
import type {
  AppErrorLogEntry,
  AppErrorSource,
  PlatformAdmin,
  PlatformAdminInput,
  UserMembership,
  Workspace,
  WorkspaceInvite,
  WorkspaceMember,
  WorkspaceRole,
} from '@/src/types/ledger';

function tsToMs(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (val && typeof val === 'object' && 'toMillis' in val && typeof (val as { toMillis: () => number }).toMillis === 'function') {
    return (val as { toMillis: () => number }).toMillis();
  }
  return Date.now();
}

/**
 * Hook de gerenciamento de empresas (workspaces), membros, convites e logotipo em nuvem.
 * Controla o contexto da empresa ativa, permissões RBAC (`admin`, `operator`, `viewer`),
 * convites pendentes por e-mail e leitura dos logs de erro da empresa.
 */
export function useWorkspace() {
  const { authReady, user } = useAuth();
  const uid = user?.uid ?? null;
  const userEmailLower = (user?.email ?? '').trim().toLowerCase();
  const isBaseMaster = Boolean(user?.emailVerified && isMasterEmail(user?.email));

  const [membershipsLoaded, setMembershipsLoaded] = useState(false);
  const [allWorkspacesLoaded, setAllWorkspacesLoaded] = useState(false);
  const [invitesLoaded, setInvitesLoaded] = useState(false);

  const [platformAdmins, setPlatformAdmins] = useState<PlatformAdmin[]>([]);
  const [memberships, setMemberships] = useState<UserMembership[]>([]);
  const [allWorkspaces, setAllWorkspaces] = useState<Workspace[]>([]);
  const [pendingInvites, setPendingInvites] = useState<WorkspaceInvite[]>([]);
  const [sentInvites, setSentInvites] = useState<WorkspaceInvite[]>([]);
  const [activeWorkspaceId, setActiveWorkspaceIdState] = useState<string | null>(null);
  const [activeWorkspace, setActiveWorkspace] = useState<Workspace | null>(null);
  const [workspaceLogo, setWorkspaceLogo] = useState<string | null>(null);
  const [logoSaving, setLogoSaving] = useState(false);
  const [members, setMembers] = useState<WorkspaceMember[]>([]);
  const [cloudErrorLogs, setCloudErrorLogs] = useState<AppErrorLogEntry[]>([]);
  const [listenerError, setListenerError] = useState<Error | null>(null);
  const migratedLogoWorkspacesRef = useRef<Set<string>>(new Set());
  const deletingWorkspaceIdsRef = useRef<Set<string>>(new Set());

  const isMaster = useMemo(
    () =>
      Boolean(
        user?.emailVerified &&
          isMasterEmail(
            user?.email,
            platformAdmins.map((admin) => admin.email)
          )
      ),
    [user?.emailVerified, user?.email, platformAdmins]
  );

  // Reset state when signed out
  useEffect(() => {
    if (!authReady || !uid || !user) {
      setMembershipsLoaded(false);
      setAllWorkspacesLoaded(false);
      setInvitesLoaded(false);
      setPlatformAdmins([]);
      setMemberships([]);
      setAllWorkspaces([]);
      setPendingInvites([]);
      setSentInvites([]);
      setActiveWorkspaceIdState(null);
      setActiveWorkspace(null);
      setWorkspaceLogo(null);
      setMembers([]);
      setCloudErrorLogs([]);
      setListenerError(null);
    }
  }, [authReady, uid, user]);

  // Listen to platform admins stored in Firestore
  useEffect(() => {
    if (!authReady || !uid || !userEmailLower) {
      setPlatformAdmins([]);
      return;
    }
    let cancelled = false;
    const q = isBaseMaster
      ? query(collection(db, 'platformAdmins'), limit(50))
      : query(collection(db, 'platformAdmins'), where('email', '==', userEmailLower), limit(5));
    const unsub = onSnapshot(
      q,
      (snap) => {
        if (cancelled) return;
        const list: PlatformAdmin[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              ownerId: String(data.ownerId ?? ''),
              email: String(data.email ?? '').trim().toLowerCase(),
              label: String(data.label ?? ''),
              createdAtMs: tsToMs(data.createdAt),
              updatedAtMs: tsToMs(data.updatedAt),
            };
          })
          .sort((a, b) => a.email.localeCompare(b.email, 'pt-BR'));
        setPlatformAdmins(list);
      },
      () => {
        if (!cancelled) {
          setPlatformAdmins([]);
        }
      }
    );
    return () => {
      cancelled = true;
      unsub();
    };
  }, [authReady, uid, userEmailLower, isBaseMaster]);

  // Listen to user memberships (without auto-creating a workspace)
  useEffect(() => {
    if (!authReady || !uid) return;
    let cancelled = false;
    setMembershipsLoaded(false);
    const path = `users/${uid}/memberships`;
    const q = query(collection(db, 'users', uid, 'memberships'), limit(50));
    const unsub = onSnapshot(
      q,
      (snap) => {
        if (cancelled) return;
        const list: UserMembership[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            workspaceId: String(data.workspaceId ?? d.id),
            workspaceName: String(data.workspaceName ?? 'Empresa'),
            role: (data.role as WorkspaceRole) ?? 'viewer',
            joinedAtMs: tsToMs(data.joinedAt),
          };
        });
        setMemberships(list);
        setMembershipsLoaded(true);
      },
      (err) => {
        if (!cancelled) {
          setListenerError(createFirestoreError(err, OperationType.LIST, path));
        }
      }
    );
    return () => {
      cancelled = true;
      unsub();
    };
  }, [authReady, uid]);

  // Master user: listen to all workspaces across platform
  useEffect(() => {
    if (!authReady || !uid) return;
    if (!isMaster) {
      setAllWorkspaces([]);
      setAllWorkspacesLoaded(true);
      return;
    }
    let cancelled = false;
    setAllWorkspacesLoaded(false);
    const q = query(collection(db, 'workspaces'), limit(50));
    const unsub = onSnapshot(
      q,
      (snap) => {
        if (cancelled) return;
        const list: Workspace[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            ownerId: String(data.ownerId ?? ''),
            name: String(data.name ?? 'Empresa'),
            pixKey: String(data.pixKey ?? ''),
            createdAtMs: tsToMs(data.createdAt),
            updatedAtMs: tsToMs(data.updatedAt),
          };
        });
        list.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
        setAllWorkspaces(list);
        setAllWorkspacesLoaded(true);
      },
      (err) => {
        if (!cancelled) {
          setListenerError(createFirestoreError(err, OperationType.LIST, 'workspaces'));
        }
      }
    );
    return () => {
      cancelled = true;
      unsub();
    };
  }, [authReady, uid, isMaster]);

  // Listen to pending invites addressed to current user's verified email
  useEffect(() => {
    if (!authReady || !uid) return;
    if (!userEmailLower) {
      setPendingInvites([]);
      setInvitesLoaded(true);
      return;
    }
    let cancelled = false;
    setInvitesLoaded(false);
    const q = query(
      collection(db, 'workspaceInvites'),
      where('invitedEmail', '==', userEmailLower),
      limit(50)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        if (cancelled) return;
        const list: WorkspaceInvite[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              workspaceId: String(data.workspaceId ?? ''),
              workspaceName: String(data.workspaceName ?? 'Empresa'),
              invitedEmail: String(data.invitedEmail ?? ''),
              role: (data.role === 'viewer' ? 'viewer' : 'operator') as WorkspaceInvite['role'],
              invitedByUid: String(data.invitedByUid ?? ''),
              invitedByEmail: String(data.invitedByEmail ?? ''),
              status: (data.status === 'accepted' ? 'accepted' : 'pending') as WorkspaceInvite['status'],
              createdAtMs: tsToMs(data.createdAt),
            };
          })
          .filter((inv) => inv.status === 'pending');
        setPendingInvites(list);
        setInvitesLoaded(true);
      },
      (err) => {
        if (!cancelled) {
          setListenerError(createFirestoreError(err, OperationType.LIST, 'workspaceInvites'));
        }
      }
    );
    return () => {
      cancelled = true;
      unsub();
    };
  }, [authReady, uid, userEmailLower]);

  const ready = Boolean(authReady && uid && user && membershipsLoaded && allWorkspacesLoaded && invitesLoaded);

  const availableWorkspaces: UserMembership[] = useMemo(() => {
    if (!isMaster || allWorkspaces.length === 0) {
      return memberships;
    }
    const map = new Map<string, UserMembership>();
    for (const m of memberships) {
      map.set(m.workspaceId, m);
    }
    for (const ws of allWorkspaces) {
      if (!map.has(ws.id)) {
        map.set(ws.id, {
          workspaceId: ws.id,
          workspaceName: ws.name,
          role: 'admin',
          joinedAtMs: ws.createdAtMs,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => a.workspaceName.localeCompare(b.workspaceName, 'pt-BR'));
  }, [isMaster, allWorkspaces, memberships]);

  const resolvedActiveWorkspaceId = useMemo(() => {
    if (!ready || !uid || availableWorkspaces.length === 0) {
      return null;
    }
    if (activeWorkspaceId && availableWorkspaces.some((w) => w.workspaceId === activeWorkspaceId)) {
      return activeWorkspaceId;
    }
    const saved = localStorage.getItem(`contacerta_active_ws_${uid}`);
    if (saved && availableWorkspaces.some((w) => w.workspaceId === saved)) {
      return saved;
    }
    return availableWorkspaces[0].workspaceId;
  }, [ready, uid, availableWorkspaces, activeWorkspaceId]);

  // Keep activeWorkspaceId state synchronized with resolved workspace
  useEffect(() => {
    if (!ready || !uid) return;
    if (resolvedActiveWorkspaceId !== activeWorkspaceId) {
      setActiveWorkspaceIdState(resolvedActiveWorkspaceId);
    }
  }, [ready, uid, resolvedActiveWorkspaceId, activeWorkspaceId]);

  useEffect(() => {
    setErrorLogContext({
      workspaceId: resolvedActiveWorkspaceId,
      uid,
      email: user?.email ?? null,
    });
  }, [resolvedActiveWorkspaceId, uid, user?.email]);

  // Listen to active workspace details, members & branding logo
  useEffect(() => {
    if (!ready || !uid || !resolvedActiveWorkspaceId) {
      setActiveWorkspace(null);
      setWorkspaceLogo(null);
      setMembers([]);
      return;
    }
    const currentWorkspaceId = resolvedActiveWorkspaceId;
    let cancelled = false;

    const handleScopedListenerError = (err: unknown, op: OperationType, path: string) => {
      if (cancelled || deletingWorkspaceIdsRef.current.has(currentWorkspaceId)) return;
      setListenerError(createFirestoreError(err, op, path));
    };

    const unsubWs = onSnapshot(
      doc(db, 'workspaces', currentWorkspaceId),
      (snap) => {
        if (cancelled) return;
        if (!snap.exists()) {
          setActiveWorkspace(null);
          return;
        }
        const data = snap.data();
        setActiveWorkspace({
          id: snap.id,
          ownerId: String(data.ownerId ?? ''),
          name: String(data.name ?? 'Empresa'),
          pixKey: String(data.pixKey ?? ''),
          createdAtMs: tsToMs(data.createdAt),
          updatedAtMs: tsToMs(data.updatedAt),
        });
      },
      (err) => handleScopedListenerError(err, OperationType.GET, `workspaces/${currentWorkspaceId}`)
    );

    const unsubMembers = onSnapshot(
      query(collection(db, 'workspaces', currentWorkspaceId, 'members'), limit(100)),
      (snap) => {
        if (cancelled) return;
        const list: WorkspaceMember[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            workspaceId: String(data.workspaceId ?? currentWorkspaceId),
            uid: String(data.uid ?? d.id),
            email: String(data.email ?? ''),
            displayName: String(data.displayName ?? ''),
            role: (data.role as WorkspaceRole) ?? 'viewer',
            inviteId: String(data.inviteId ?? ''),
            joinedAtMs: tsToMs(data.joinedAt),
          };
        });
        list.sort((a, b) => {
          if (a.role === 'admin' && b.role !== 'admin') return -1;
          if (a.role !== 'admin' && b.role === 'admin') return 1;
          return a.email.localeCompare(b.email);
        });
        setMembers(list);
      },
      (err) => handleScopedListenerError(err, OperationType.LIST, `workspaces/${currentWorkspaceId}/members`)
    );

    const logoDocRef = doc(db, 'workspaces', currentWorkspaceId, 'branding', 'logo');
    const unsubBranding = onSnapshot(
      logoDocRef,
      (snap) => {
        if (cancelled) return;
        if (snap.exists()) {
          const data = snap.data();
          const cloudUrl = typeof data.logoDataUrl === 'string' && data.logoDataUrl.length > 0 ? data.logoDataUrl : null;
          setWorkspaceLogo(cloudUrl);
          cacheWorkspaceLogoLocally(currentWorkspaceId, cloudUrl);
          return;
        }

        const localCachedLogo = getWorkspaceLogo(currentWorkspaceId);
        setWorkspaceLogo(localCachedLogo);
      },
      (err) => handleScopedListenerError(err, OperationType.GET, `workspaces/${currentWorkspaceId}/branding/logo`)
    );

    return () => {
      cancelled = true;
      unsubWs();
      unsubMembers();
      unsubBranding();
    };
  }, [ready, uid, resolvedActiveWorkspaceId]);

  const activeRole: WorkspaceRole = useMemo(() => {
    if (!uid || !resolvedActiveWorkspaceId) return 'viewer';
    if (isMaster || activeWorkspace?.ownerId === uid || resolvedActiveWorkspaceId === uid) return 'admin';
    const member = members.find((m) => m.uid === uid);
    if (member) return member.role;
    const membership = availableWorkspaces.find((m) => m.workspaceId === resolvedActiveWorkspaceId);
    return membership?.role ?? 'viewer';
  }, [uid, resolvedActiveWorkspaceId, activeWorkspace?.ownerId, isMaster, members, availableWorkspaces]);

  // Listen to invites sent by this admin (or all invites for active workspace if Master)
  useEffect(() => {
    if (!ready || !uid || !resolvedActiveWorkspaceId || activeRole !== 'admin') {
      setSentInvites([]);
      return;
    }
    let cancelled = false;
    const targetWorkspaceId = resolvedActiveWorkspaceId;
    const q = isMaster
      ? query(collection(db, 'workspaceInvites'), limit(100))
      : query(collection(db, 'workspaceInvites'), where('invitedByUid', '==', uid), limit(100));
    const unsub = onSnapshot(
      q,
      (snap) => {
        if (cancelled) return;
        const list: WorkspaceInvite[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              workspaceId: String(data.workspaceId ?? ''),
              workspaceName: String(data.workspaceName ?? ''),
              invitedEmail: String(data.invitedEmail ?? ''),
              role: (data.role === 'viewer' ? 'viewer' : 'operator') as WorkspaceInvite['role'],
              invitedByUid: String(data.invitedByUid ?? ''),
              invitedByEmail: String(data.invitedByEmail ?? ''),
              status: (data.status === 'accepted' ? 'accepted' : 'pending') as WorkspaceInvite['status'],
              createdAtMs: tsToMs(data.createdAt),
            };
          })
          .filter((inv) => inv.workspaceId === targetWorkspaceId && inv.status === 'pending');
        setSentInvites(list);
      },
      (err) => {
        if (!cancelled) {
          setListenerError(createFirestoreError(err, OperationType.LIST, 'workspaceInvites'));
        }
      }
    );
    return () => {
      cancelled = true;
      unsub();
    };
  }, [ready, uid, resolvedActiveWorkspaceId, activeRole, isMaster]);

  // Listen to workspace cloud error logs (Admin / Master only)
  useEffect(() => {
    if (!ready || !uid || !resolvedActiveWorkspaceId || (activeRole !== 'admin' && !isMaster)) {
      setCloudErrorLogs([]);
      return;
    }
    let cancelled = false;
    const targetWorkspaceId = resolvedActiveWorkspaceId;
    const q = query(
      collection(db, 'workspaces', targetWorkspaceId, 'errorLogs'),
      orderBy('createdAt', 'desc'),
      limit(50)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        if (cancelled) return;
        const list: AppErrorLogEntry[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            workspaceId: targetWorkspaceId,
            ownerId: String(data.ownerId ?? ''),
            userEmail: String(data.userEmail ?? ''),
            source: (String(data.source ?? 'runtime') as AppErrorSource),
            operation: String(data.operation ?? ''),
            path: String(data.path ?? ''),
            message: String(data.message ?? ''),
            details: String(data.details ?? ''),
            buildId: String(data.buildId ?? ''),
            createdAtMs: tsToMs(data.createdAt),
            origin: 'cloud',
          };
        });
        setCloudErrorLogs(list);
      },
      (err) => {
        if (!cancelled && !deletingWorkspaceIdsRef.current.has(targetWorkspaceId)) {
          setListenerError(createFirestoreError(err, OperationType.LIST, `workspaces/${targetWorkspaceId}/errorLogs`));
        }
      }
    );
    return () => {
      cancelled = true;
      unsub();
    };
  }, [ready, uid, resolvedActiveWorkspaceId, activeRole, isMaster]);

  function selectWorkspace(workspaceId: string) {
    if (uid) {
      localStorage.setItem(`contacerta_active_ws_${uid}`, workspaceId);
    }
    setActiveWorkspaceIdState(workspaceId);
  }

  async function createWorkspace(rawName: string, rawPixKey: string = ''): Promise<string> {
    if (!uid || !user) throw new Error('Usuário não autenticado.');
    if (!isMaster) throw new Error('Apenas o usuário Master pode criar novas empresas.');
    const trimmed = rawName.trim().slice(0, BLUEPRINT_LIMITS.WORKSPACE_NAME_MAX);
    const trimmedPix = rawPixKey.trim().slice(0, BLUEPRINT_LIMITS.WORKSPACE_PIX_KEY_MAX);
    if (!trimmed) throw new Error('Informe um nome válido para a empresa.');

    const wsRef = doc(collection(db, 'workspaces'));
    const batch = writeBatch(db);
    batch.set(wsRef, {
      ownerId: uid,
      name: trimmed,
      pixKey: trimmedPix,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'workspaces', wsRef.id, 'members', uid), {
      workspaceId: wsRef.id,
      uid,
      email: userEmailLower || 'master@conta.local',
      displayName: (user.displayName ?? 'Proprietário').slice(0, 120),
      role: 'admin',
      inviteId: '',
      joinedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'users', uid, 'memberships', wsRef.id), {
      workspaceId: wsRef.id,
      workspaceName: trimmed,
      role: 'admin',
      joinedAt: serverTimestamp(),
    });

    for (const categoryName of DEFAULT_CATEGORY_NAMES) {
      const catRef = doc(collection(db, 'workspaces', wsRef.id, 'categories'));
      batch.set(catRef, {
        ownerId: uid,
        name: categoryName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const method of DEFAULT_PAYMENT_METHODS) {
      const methodRef = doc(collection(db, 'workspaces', wsRef.id, 'paymentMethods'));
      batch.set(methodRef, {
        ownerId: uid,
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
        ownerId: uid,
        code: basicUnit.code,
        label: basicUnit.label,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    try {
      await batch.commit();
      selectWorkspace(wsRef.id);
      return wsRef.id;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `workspaces/${wsRef.id}`);
    }
  }

  async function updateWorkspaceDetails(nextName: string, nextPixKey: string): Promise<void> {
    if (!uid || !resolvedActiveWorkspaceId) throw new Error('Espaço de trabalho não carregado.');
    const trimmedName = nextName.trim().slice(0, BLUEPRINT_LIMITS.WORKSPACE_NAME_MAX);
    const trimmedPix = nextPixKey.trim().slice(0, BLUEPRINT_LIMITS.WORKSPACE_PIX_KEY_MAX);
    if (!trimmedName) throw new Error('Informe um nome válido para a empresa.');

    try {
      await updateDoc(doc(db, 'workspaces', resolvedActiveWorkspaceId), {
        name: trimmedName,
        pixKey: trimmedPix,
        updatedAt: serverTimestamp(),
      });
      if (memberships.some((m) => m.workspaceId === resolvedActiveWorkspaceId)) {
        await updateDoc(doc(db, 'users', uid, 'memberships', resolvedActiveWorkspaceId), {
          workspaceId: resolvedActiveWorkspaceId,
          workspaceName: trimmedName,
          role: activeRole,
          joinedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `workspaces/${resolvedActiveWorkspaceId}`);
    }
  }

  async function renameWorkspace(nextName: string): Promise<void> {
    await updateWorkspaceDetails(nextName, activeWorkspace?.pixKey ?? '');
  }

  const saveWorkspaceLogo = useCallback(
    async (dataUrl: string | null): Promise<void> => {
      if (!uid || !resolvedActiveWorkspaceId) {
        throw new Error('Empresa não carregada.');
      }
      if (dataUrl !== null && !isValidLogoDataUrl(dataUrl)) {
        throw new Error('Formato ou tamanho de logotipo inválido para salvar na nuvem.');
      }

      const targetWorkspaceId = resolvedActiveWorkspaceId;
      const logoRef = doc(db, 'workspaces', targetWorkspaceId, 'branding', 'logo');
      setLogoSaving(true);
      try {
        if (dataUrl === null) {
          await deleteDoc(logoRef);
          cacheWorkspaceLogoLocally(targetWorkspaceId, null);
          setWorkspaceLogo(null);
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
        cacheWorkspaceLogoLocally(targetWorkspaceId, dataUrl);
        setWorkspaceLogo(dataUrl);
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `workspaces/${targetWorkspaceId}/branding/logo`);
      } finally {
        setLogoSaving(false);
      }
    },
    [uid, resolvedActiveWorkspaceId]
  );

  // Auto-migrate legacy local-only logo to cloud once when an admin opens the workspace
  useEffect(() => {
    if (!ready || !uid || !resolvedActiveWorkspaceId || activeRole !== 'admin') return;
    const targetWorkspaceId = resolvedActiveWorkspaceId;
    if (migratedLogoWorkspacesRef.current.has(targetWorkspaceId)) return;

    const localLogo = getWorkspaceLogo(targetWorkspaceId);
    if (!localLogo || !isValidLogoDataUrl(localLogo)) return;

    migratedLogoWorkspacesRef.current.add(targetWorkspaceId);
    let cancelled = false;
    void (async () => {
      try {
        const logoRef = doc(db, 'workspaces', targetWorkspaceId, 'branding', 'logo');
        const snap = await getDoc(logoRef);
        if (!snap.exists() && !cancelled) {
          await setDoc(logoRef, {
            ownerId: uid,
            logoDataUrl: localLogo,
            updatedAt: serverTimestamp(),
          });
        }
      } catch {
        // Silent retry next session if offline
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [ready, uid, resolvedActiveWorkspaceId, activeRole]);

  async function inviteMember(rawEmail: string, role: Exclude<WorkspaceRole, 'admin'>): Promise<WorkspaceInvite> {
    if (!uid || !resolvedActiveWorkspaceId || !activeWorkspace) throw new Error('Espaço não carregado.');
    const targetWorkspaceId = resolvedActiveWorkspaceId;
    const emailCheck = validateInviteEmail(rawEmail);
    if (!emailCheck.valid) throw new Error(emailCheck.error ?? 'E-mail inválido.');

    if (emailCheck.normalized === userEmailLower) {
      throw new Error('Você já faz parte desta empresa.');
    }
    if (members.some((m) => m.email.toLowerCase() === emailCheck.normalized)) {
      throw new Error('Este e-mail já pertence à equipe.');
    }
    if (sentInvites.some((i) => i.invitedEmail === emailCheck.normalized)) {
      throw new Error('Já existe um convite pendente para este e-mail.');
    }

    const inviteRef = doc(collection(db, 'workspaceInvites'));
    try {
      const batch = writeBatch(db);
      batch.set(inviteRef, {
        workspaceId: targetWorkspaceId,
        workspaceName: activeWorkspace.name,
        invitedEmail: emailCheck.normalized,
        role,
        invitedByUid: uid,
        invitedByEmail: userEmailLower,
        status: 'pending',
        createdAt: serverTimestamp(),
      });
      await batch.commit();
      return {
        id: inviteRef.id,
        workspaceId: targetWorkspaceId,
        workspaceName: activeWorkspace.name,
        invitedEmail: emailCheck.normalized,
        role,
        invitedByUid: uid,
        invitedByEmail: userEmailLower,
        status: 'pending',
        createdAtMs: Date.now(),
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `workspaceInvites/${inviteRef.id}`);
    }
  }

  async function acceptInvite(invite: WorkspaceInvite): Promise<void> {
    if (!uid || !user) throw new Error('Usuário não autenticado.');
    const batch = writeBatch(db);
    batch.set(doc(db, 'workspaces', invite.workspaceId, 'members', uid), {
      workspaceId: invite.workspaceId,
      uid,
      email: userEmailLower,
      displayName: (user.displayName ?? userEmailLower).slice(0, 120),
      role: invite.role,
      inviteId: invite.id,
      joinedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'users', uid, 'memberships', invite.workspaceId), {
      workspaceId: invite.workspaceId,
      workspaceName: invite.workspaceName,
      role: invite.role,
      joinedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'workspaceInvites', invite.id), {
      status: 'accepted',
    });

    try {
      await batch.commit();
      selectWorkspace(invite.workspaceId);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `workspaceInvites/${invite.id}`);
    }
  }

  async function declineInvite(inviteId: string): Promise<void> {
    try {
      await deleteDoc(doc(db, 'workspaceInvites', inviteId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `workspaceInvites/${inviteId}`);
    }
  }

  async function cancelInvite(inviteId: string): Promise<void> {
    try {
      await deleteDoc(doc(db, 'workspaceInvites', inviteId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `workspaceInvites/${inviteId}`);
    }
  }

  async function updateMemberRole(memberUid: string, role: WorkspaceRole): Promise<void> {
    if (!resolvedActiveWorkspaceId) return;
    const targetWorkspaceId = resolvedActiveWorkspaceId;
    const member = members.find((m) => m.uid === memberUid);
    if (!member) return;
    try {
      await updateDoc(doc(db, 'workspaces', targetWorkspaceId, 'members', memberUid), {
        role,
        displayName: member.displayName,
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `workspaces/${targetWorkspaceId}/members/${memberUid}`);
    }
  }

  async function removeMember(memberUid: string): Promise<void> {
    if (!resolvedActiveWorkspaceId) return;
    const targetWorkspaceId = resolvedActiveWorkspaceId;
    const batch = writeBatch(db);
    batch.delete(doc(db, 'workspaces', targetWorkspaceId, 'members', memberUid));
    batch.delete(doc(db, 'users', memberUid, 'memberships', targetWorkspaceId));
    try {
      await batch.commit();
      if (memberUid === uid && uid) {
        localStorage.removeItem(`contacerta_active_ws_${uid}`);
        setActiveWorkspaceIdState(null);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `workspaces/${targetWorkspaceId}/members/${memberUid}`);
    }
  }

  async function deleteWorkspace(workspaceId: string): Promise<void> {
    if (!uid || !user) throw new Error('Usuário não autenticado.');
    if (!isMaster) throw new Error('Apenas o usuário Master pode excluir empresas.');
    if (!workspaceId) throw new Error('Empresa inválida.');

    deletingWorkspaceIdsRef.current.add(workspaceId);
    if (localStorage.getItem(`contacerta_active_ws_${uid}`) === workspaceId) {
      localStorage.removeItem(`contacerta_active_ws_${uid}`);
    }
    if (resolvedActiveWorkspaceId === workspaceId) {
      const nextWorkspace = availableWorkspaces.find((w) => w.workspaceId !== workspaceId);
      setActiveWorkspaceIdState(nextWorkspace?.workspaceId ?? null);
    }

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
    } finally {
      deletingWorkspaceIdsRef.current.delete(workspaceId);
    }
  }

  async function clearCloudErrorLogs(): Promise<void> {
    if (!uid || !resolvedActiveWorkspaceId) return;
    if (activeRole !== 'admin' && !isMaster) {
      throw new Error('Apenas administradores ou Master podem limpar o histórico de erros na nuvem.');
    }
    const targetWorkspaceId = resolvedActiveWorkspaceId;
    try {
      while (true) {
        const snap = await getDocs(
          query(collection(db, 'workspaces', targetWorkspaceId, 'errorLogs'), limit(400))
        );
        if (snap.empty) break;
        const batch = writeBatch(db);
        for (const logDoc of snap.docs) {
          batch.delete(logDoc.ref);
        }
        await batch.commit();
        if (snap.docs.length < 400) break;
      }
      setCloudErrorLogs([]);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `workspaces/${targetWorkspaceId}/errorLogs`);
    }
  }

  async function createPlatformAdmin(input: PlatformAdminInput): Promise<void> {
    if (!uid || !isBaseMaster) {
      throw new Error('Apenas o usuário Master principal pode cadastrar administradores Master no banco.');
    }
    const check = validatePlatformAdminInput(input, platformAdmins);
    if (!check.valid) throw new Error(check.errors[0]);
    const ref = doc(collection(db, 'platformAdmins'));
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

  async function updatePlatformAdmin(adminId: string, input: PlatformAdminInput): Promise<void> {
    if (!uid || !isBaseMaster) {
      throw new Error('Apenas o usuário Master principal pode editar administradores Master no banco.');
    }
    const check = validatePlatformAdminInput(input, platformAdmins, adminId);
    if (!check.valid) throw new Error(check.errors[0]);
    try {
      await updateDoc(doc(db, 'platformAdmins', adminId), {
        email: check.sanitized.email,
        label: check.sanitized.label,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `platformAdmins/${adminId}`);
    }
  }

  async function deletePlatformAdmin(adminId: string): Promise<void> {
    if (!uid || !isBaseMaster) {
      throw new Error('Apenas o usuário Master principal pode excluir administradores Master no banco.');
    }
    try {
      await deleteDoc(doc(db, 'platformAdmins', adminId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `platformAdmins/${adminId}`);
    }
  }

  if (listenerError) {
    throw listenerError;
  }

  return {
    ready,
    isMaster,
    isBaseMaster,
    platformAdmins,
    activeWorkspaceId: resolvedActiveWorkspaceId,
    activeWorkspace,
    workspaceLogo,
    logoSaving,
    activeRole,
    memberships: availableWorkspaces,
    members,
    cloudErrorLogs,
    pendingInvites,
    sentInvites,
    selectWorkspace,
    createWorkspace,
    deleteWorkspace,
    renameWorkspace,
    updateWorkspaceDetails,
    saveWorkspaceLogo,
    inviteMember,
    acceptInvite,
    declineInvite,
    cancelInvite,
    updateMemberRole,
    removeMember,
    clearCloudErrorLogs,
    createPlatformAdmin,
    updatePlatformAdmin,
    deletePlatformAdmin,
  };
}
