import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '@/src/context/AuthContext';
import { setErrorLogContext } from '@/src/services/errorLogService';
import { getWorkspaceLogo, isValidLogoDataUrl } from '@/src/services/logoService';
import {
  acceptWorkspaceInviteRecord,
  clearCloudErrorLogsRecords,
  clearSavedActiveWorkspaceId,
  createPlatformAdminRecord,
  createWorkspaceInviteRecord,
  createWorkspaceRecord,
  deletePlatformAdminRecord,
  deleteWorkspaceCascadeRecord,
  deleteWorkspaceInviteRecord,
  getSavedActiveWorkspaceId,
  migrateLocalLogoToCloud,
  removeWorkspaceMemberRecord,
  saveActiveWorkspaceId,
  saveCloudWorkspaceLogo,
  subscribeActiveWorkspaceBundle,
  subscribeAllWorkspaces,
  subscribeCloudErrorLogs,
  subscribePendingInvites,
  subscribePlatformAdmins,
  subscribeSentInvites,
  subscribeUserMemberships,
  updatePlatformAdminRecord,
  updateWorkspaceDetailsRecord,
  updateWorkspaceMemberRoleRecord,
} from '@/src/services/workspaceService';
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
import { isMasterEmail } from '@/src/utils/ledger';

/**
 * Hook de gerenciamento de empresas (workspaces), membros, convites e logotipo em nuvem.
 * Coordena o estado React e delega persistência/assinaturas para `workspaceService`.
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
  const [missingCloudLogoWsId, setMissingCloudLogoWsId] = useState<string | null>(null);
  const migratedLogoWorkspacesRef = useRef<Set<string>>(new Set());
  const deletingWorkspaceIdsRef = useRef<Set<string>>(new Set());
  const readyUidRef = useRef<string | null>(null);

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

  useEffect(() => {
    if (!authReady || !uid) {
      readyUidRef.current = null;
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
      setMissingCloudLogoWsId(null);
    }
  }, [authReady, uid]);

  useEffect(() => {
    if (!authReady || !uid || !userEmailLower) {
      setPlatformAdmins([]);
      return;
    }
    let cancelled = false;
    const unsub = subscribePlatformAdmins(
      userEmailLower,
      isBaseMaster,
      (list) => {
        if (!cancelled) setPlatformAdmins(list);
      },
      () => {
        if (!cancelled) setPlatformAdmins([]);
      }
    );
    return () => {
      cancelled = true;
      unsub();
    };
  }, [authReady, uid, userEmailLower, isBaseMaster]);

  useEffect(() => {
    if (!authReady || !uid) return;
    let cancelled = false;
    setMembershipsLoaded(false);
    const unsub = subscribeUserMemberships(
      uid,
      (list) => {
        if (cancelled) return;
        setMemberships(list);
        setMembershipsLoaded(true);
      },
      (err) => {
        if (!cancelled) setListenerError(err);
      }
    );
    return () => {
      cancelled = true;
      unsub();
    };
  }, [authReady, uid]);

  useEffect(() => {
    if (!authReady || !uid) return;
    if (!isMaster) {
      setAllWorkspaces([]);
      setAllWorkspacesLoaded(true);
      return;
    }
    let cancelled = false;
    if (readyUidRef.current !== uid) {
      setAllWorkspacesLoaded(false);
    }
    const unsub = subscribeAllWorkspaces(
      (list) => {
        if (cancelled) return;
        setAllWorkspaces(list);
        setAllWorkspacesLoaded(true);
      },
      (err) => {
        if (!cancelled) setListenerError(err);
      }
    );
    return () => {
      cancelled = true;
      unsub();
    };
  }, [authReady, uid, isMaster]);

  useEffect(() => {
    if (!authReady || !uid) return;
    if (!userEmailLower) {
      setPendingInvites([]);
      setInvitesLoaded(true);
      return;
    }
    let cancelled = false;
    if (readyUidRef.current !== uid) {
      setInvitesLoaded(false);
    }
    const unsub = subscribePendingInvites(
      userEmailLower,
      (list) => {
        if (cancelled) return;
        setPendingInvites(list);
        setInvitesLoaded(true);
      },
      (err) => {
        if (!cancelled) setListenerError(err);
      }
    );
    return () => {
      cancelled = true;
      unsub();
    };
  }, [authReady, uid, userEmailLower]);

  const rawReady = Boolean(authReady && uid && user && membershipsLoaded && allWorkspacesLoaded && invitesLoaded);
  if (rawReady && uid) {
    readyUidRef.current = uid;
  }
  const ready = Boolean(authReady && uid && user && (rawReady || readyUidRef.current === uid));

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
    const saved = getSavedActiveWorkspaceId(uid);
    if (saved && availableWorkspaces.some((w) => w.workspaceId === saved)) {
      return saved;
    }
    return availableWorkspaces[0].workspaceId;
  }, [ready, uid, availableWorkspaces, activeWorkspaceId]);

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

  useEffect(() => {
    if (!ready || !uid || !resolvedActiveWorkspaceId) {
      setActiveWorkspace(null);
      setWorkspaceLogo(null);
      setMissingCloudLogoWsId(null);
      setMembers([]);
      return;
    }
    const currentWorkspaceId = resolvedActiveWorkspaceId;
    let cancelled = false;

    const unsub = subscribeActiveWorkspaceBundle(currentWorkspaceId, {
      onWorkspace: (ws) => {
        if (!cancelled) setActiveWorkspace(ws);
      },
      onMembers: (list) => {
        if (!cancelled) setMembers(list);
      },
      onLogo: (logoUrl, missingCloudLogo) => {
        if (cancelled) return;
        setMissingCloudLogoWsId(missingCloudLogo ? currentWorkspaceId : null);
        setWorkspaceLogo(logoUrl);
      },
      onError: (err) => {
        if (cancelled || deletingWorkspaceIdsRef.current.has(currentWorkspaceId)) return;
        setListenerError(err);
      },
    });

    return () => {
      cancelled = true;
      unsub();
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

  useEffect(() => {
    if (!ready || !uid || !resolvedActiveWorkspaceId || activeRole !== 'admin') {
      setSentInvites([]);
      return;
    }
    let cancelled = false;
    const unsub = subscribeSentInvites(
      resolvedActiveWorkspaceId,
      uid,
      isMaster,
      (list) => {
        if (!cancelled) setSentInvites(list);
      },
      (err) => {
        if (!cancelled) setListenerError(err);
      }
    );
    return () => {
      cancelled = true;
      unsub();
    };
  }, [ready, uid, resolvedActiveWorkspaceId, activeRole, isMaster]);

  useEffect(() => {
    if (!ready || !uid || !resolvedActiveWorkspaceId || (activeRole !== 'admin' && !isMaster)) {
      setCloudErrorLogs([]);
      return;
    }
    let cancelled = false;
    const targetWorkspaceId = resolvedActiveWorkspaceId;
    const unsub = subscribeCloudErrorLogs(
      targetWorkspaceId,
      (list) => {
        if (!cancelled) setCloudErrorLogs(list);
      },
      (err) => {
        if (!cancelled && !deletingWorkspaceIdsRef.current.has(targetWorkspaceId)) {
          setListenerError(err);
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
      saveActiveWorkspaceId(uid, workspaceId);
    }
    setActiveWorkspaceIdState(workspaceId);
  }

  async function createWorkspace(rawName: string, rawPixKey: string = ''): Promise<string> {
    if (!uid || !user) throw new Error('Usuário não autenticado.');
    if (!isMaster) throw new Error('Apenas o usuário Master pode criar novas empresas.');
    const workspaceId = await createWorkspaceRecord({
      uid,
      userEmailLower,
      displayName: user.displayName,
      rawName,
      rawPixKey,
    });
    selectWorkspace(workspaceId);
    return workspaceId;
  }

  async function updateWorkspaceDetails(nextName: string, nextPixKey: string): Promise<void> {
    if (!uid || !resolvedActiveWorkspaceId) throw new Error('Espaço de trabalho não carregado.');
    await updateWorkspaceDetailsRecord({
      uid,
      workspaceId: resolvedActiveWorkspaceId,
      nextName,
      nextPixKey,
      hasOwnMembership: memberships.some((m) => m.workspaceId === resolvedActiveWorkspaceId),
      activeRole,
    });
  }

  async function renameWorkspace(nextName: string): Promise<void> {
    await updateWorkspaceDetails(nextName, activeWorkspace?.pixKey ?? '');
  }

  const saveWorkspaceLogo = useCallback(
    async (dataUrl: string | null): Promise<void> => {
      if (!uid || !resolvedActiveWorkspaceId) {
        throw new Error('Empresa não carregada.');
      }
      setLogoSaving(true);
      try {
        await saveCloudWorkspaceLogo(uid, resolvedActiveWorkspaceId, dataUrl);
        setWorkspaceLogo(dataUrl);
      } finally {
        setLogoSaving(false);
      }
    },
    [uid, resolvedActiveWorkspaceId]
  );

  useEffect(() => {
    if (!ready || !uid || !resolvedActiveWorkspaceId || activeRole !== 'admin') return;
    const targetWorkspaceId = resolvedActiveWorkspaceId;
    if (missingCloudLogoWsId !== targetWorkspaceId) return;
    if (migratedLogoWorkspacesRef.current.has(targetWorkspaceId)) return;

    const localLogo = getWorkspaceLogo(targetWorkspaceId);
    if (!localLogo || !isValidLogoDataUrl(localLogo)) return;

    migratedLogoWorkspacesRef.current.add(targetWorkspaceId);
    let cancelled = false;
    void (async () => {
      try {
        if (cancelled) return;
        await migrateLocalLogoToCloud(uid, targetWorkspaceId, localLogo);
      } catch {
        // Silent retry next session if offline
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [ready, uid, resolvedActiveWorkspaceId, activeRole, missingCloudLogoWsId]);

  async function inviteMember(
    rawEmail: string,
    role: Exclude<WorkspaceRole, 'admin'>
  ): Promise<WorkspaceInvite> {
    if (!uid || !resolvedActiveWorkspaceId || !activeWorkspace) throw new Error('Espaço não carregado.');
    return createWorkspaceInviteRecord({
      uid,
      userEmailLower,
      workspace: activeWorkspace,
      rawEmail,
      role,
      members,
      sentInvites,
    });
  }

  async function acceptInvite(invite: WorkspaceInvite): Promise<void> {
    if (!uid || !user) throw new Error('Usuário não autenticado.');
    await acceptWorkspaceInviteRecord({
      uid,
      userEmailLower,
      displayName: user.displayName,
      invite,
    });
    selectWorkspace(invite.workspaceId);
  }

  async function declineInvite(inviteId: string): Promise<void> {
    await deleteWorkspaceInviteRecord(inviteId);
  }

  async function cancelInvite(inviteId: string): Promise<void> {
    await deleteWorkspaceInviteRecord(inviteId);
  }

  async function updateMemberRole(memberUid: string, role: WorkspaceRole): Promise<void> {
    if (!resolvedActiveWorkspaceId) return;
    const member = members.find((m) => m.uid === memberUid);
    if (!member) return;
    await updateWorkspaceMemberRoleRecord(
      resolvedActiveWorkspaceId,
      memberUid,
      role,
      member.displayName
    );
  }

  async function removeMember(memberUid: string): Promise<void> {
    if (!resolvedActiveWorkspaceId) return;
    await removeWorkspaceMemberRecord(resolvedActiveWorkspaceId, memberUid);
    if (memberUid === uid && uid) {
      clearSavedActiveWorkspaceId(uid);
      setActiveWorkspaceIdState(null);
    }
  }

  async function deleteWorkspace(workspaceId: string): Promise<void> {
    if (!uid || !user) throw new Error('Usuário não autenticado.');
    if (!isMaster) throw new Error('Apenas o usuário Master pode excluir empresas.');
    if (!workspaceId) throw new Error('Empresa inválida.');

    deletingWorkspaceIdsRef.current.add(workspaceId);
    if (getSavedActiveWorkspaceId(uid) === workspaceId) {
      clearSavedActiveWorkspaceId(uid);
    }
    if (resolvedActiveWorkspaceId === workspaceId) {
      const nextWorkspace = availableWorkspaces.find((w) => w.workspaceId !== workspaceId);
      setActiveWorkspaceIdState(nextWorkspace?.workspaceId ?? null);
    }

    try {
      await deleteWorkspaceCascadeRecord(workspaceId);
    } finally {
      deletingWorkspaceIdsRef.current.delete(workspaceId);
    }
  }

  async function clearCloudErrorLogs(): Promise<void> {
    if (!uid || !resolvedActiveWorkspaceId) return;
    if (activeRole !== 'admin' && !isMaster) {
      throw new Error('Apenas administradores ou Master podem limpar o histórico de erros na nuvem.');
    }
    await clearCloudErrorLogsRecords(resolvedActiveWorkspaceId);
    setCloudErrorLogs([]);
  }

  async function createPlatformAdmin(input: PlatformAdminInput): Promise<void> {
    if (!uid || !isBaseMaster) {
      throw new Error('Apenas o usuário Master principal pode cadastrar administradores Master no banco.');
    }
    await createPlatformAdminRecord(uid, input, platformAdmins);
  }

  async function updatePlatformAdmin(adminId: string, input: PlatformAdminInput): Promise<void> {
    if (!uid || !isBaseMaster) {
      throw new Error('Apenas o usuário Master principal pode editar administradores Master no banco.');
    }
    await updatePlatformAdminRecord(adminId, input, platformAdmins, uid);
  }

  async function deletePlatformAdmin(adminId: string): Promise<void> {
    if (!uid || !isBaseMaster) {
      throw new Error('Apenas o usuário Master principal pode excluir administradores Master no banco.');
    }
    await deletePlatformAdminRecord(adminId);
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
