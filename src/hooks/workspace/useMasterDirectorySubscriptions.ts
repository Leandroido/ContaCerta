import { useEffect, useMemo, useRef, useState } from 'react';
import { subscribeAllWorkspaces, subscribePlatformAdmins } from '@/src/services/workspaceService';
import type { PlatformAdmin, Workspace } from '@/src/types/ledger';
import { computeIsBaseMaster, computeIsMaster } from '@/src/utils/workspaceHelpers';

interface UseMasterDirectorySubscriptionsParams {
  authReady: boolean;
  uid: string | null;
  emailVerified: boolean;
  userEmail: string | null | undefined;
  userEmailLower: string;
  onListenerError: (err: Error) => void;
}

/** Assina a lista de administradores Master e todas as empresas quando o usuário possui acesso Master. */
export function useMasterDirectorySubscriptions(params: UseMasterDirectorySubscriptionsParams) {
  const { authReady, uid, emailVerified, userEmail, userEmailLower, onListenerError } = params;
  const isBaseMaster = computeIsBaseMaster(emailVerified, userEmail);
  const [platformAdmins, setPlatformAdmins] = useState<PlatformAdmin[]>([]);
  const [allWorkspaces, setAllWorkspaces] = useState<Workspace[]>([]);
  const [allWorkspacesLoaded, setAllWorkspacesLoaded] = useState(false);
  const loadedUidRef = useRef<string | null>(null);
  const onListenerErrorRef = useRef(onListenerError);
  onListenerErrorRef.current = onListenerError;

  const isMaster = useMemo(
    () => computeIsMaster(emailVerified, userEmail, platformAdmins),
    [emailVerified, userEmail, platformAdmins]
  );

  useEffect(() => {
    if (!authReady || !uid) {
      loadedUidRef.current = null;
      setPlatformAdmins([]);
      setAllWorkspaces([]);
      setAllWorkspacesLoaded(false);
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
      (list) => !cancelled && setPlatformAdmins(list),
      () => !cancelled && setPlatformAdmins([])
    );
    return () => {
      cancelled = true;
      unsub();
    };
  }, [authReady, uid, userEmailLower, isBaseMaster]);

  useEffect(() => {
    if (!authReady || !uid) return;
    if (!isMaster) {
      setAllWorkspaces([]);
      setAllWorkspacesLoaded(true);
      return;
    }
    let cancelled = false;
    if (loadedUidRef.current !== uid) setAllWorkspacesLoaded(false);
    const unsub = subscribeAllWorkspaces(
      (list) => {
        if (cancelled) return;
        loadedUidRef.current = uid;
        setAllWorkspaces(list);
        setAllWorkspacesLoaded(true);
      },
      (err) => !cancelled && onListenerErrorRef.current(err)
    );
    return () => {
      cancelled = true;
      unsub();
    };
  }, [authReady, uid, isMaster]);

  return { isBaseMaster, isMaster, platformAdmins, allWorkspaces, allWorkspacesLoaded };
}
