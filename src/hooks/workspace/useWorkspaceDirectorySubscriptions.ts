import { useEffect, useRef, useState } from 'react';
import { useMasterDirectorySubscriptions } from '@/src/hooks/workspace/useMasterDirectorySubscriptions';
import { subscribePendingInvites, subscribeUserMemberships } from '@/src/services/workspaceService';
import type { UserMembership, WorkspaceInvite } from '@/src/types/ledger';

interface UseWorkspaceDirectorySubscriptionsParams {
  authReady: boolean;
  uid: string | null;
  hasUser: boolean;
  emailVerified: boolean;
  userEmail: string | null | undefined;
  userEmailLower: string;
  onListenerError: (err: Error) => void;
}

/** Gerencia assinaturas globais do usuário: admins Master, vínculos, empresas e convites pendentes. */
export function useWorkspaceDirectorySubscriptions(params: UseWorkspaceDirectorySubscriptionsParams) {
  const { authReady, uid, hasUser, emailVerified, userEmail, userEmailLower, onListenerError } = params;
  const masterDir = useMasterDirectorySubscriptions({
    authReady,
    uid,
    emailVerified,
    userEmail,
    userEmailLower,
    onListenerError,
  });

  const [membershipsLoaded, setMembershipsLoaded] = useState(false);
  const [invitesLoaded, setInvitesLoaded] = useState(false);
  const [memberships, setMemberships] = useState<UserMembership[]>([]);
  const [pendingInvites, setPendingInvites] = useState<WorkspaceInvite[]>([]);
  const readyUidRef = useRef<string | null>(null);
  const onListenerErrorRef = useRef(onListenerError);
  onListenerErrorRef.current = onListenerError;

  useEffect(() => {
    if (!authReady || !uid) {
      readyUidRef.current = null;
      setMembershipsLoaded(false);
      setInvitesLoaded(false);
      setMemberships([]);
      setPendingInvites([]);
    }
  }, [authReady, uid]);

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
      (err) => !cancelled && onListenerErrorRef.current(err)
    );
    return () => {
      cancelled = true;
      unsub();
    };
  }, [authReady, uid]);

  useEffect(() => {
    if (!authReady || !uid) return;
    if (!userEmailLower) {
      setPendingInvites([]);
      setInvitesLoaded(true);
      return;
    }
    let cancelled = false;
    if (readyUidRef.current !== uid) setInvitesLoaded(false);
    const unsub = subscribePendingInvites(
      userEmailLower,
      (list) => {
        if (cancelled) return;
        setPendingInvites(list);
        setInvitesLoaded(true);
      },
      (err) => !cancelled && onListenerErrorRef.current(err)
    );
    return () => {
      cancelled = true;
      unsub();
    };
  }, [authReady, uid, userEmailLower]);

  const rawReady = Boolean(
    authReady && uid && hasUser && membershipsLoaded && masterDir.allWorkspacesLoaded && invitesLoaded
  );
  if (rawReady && uid) readyUidRef.current = uid;
  const ready = Boolean(authReady && uid && hasUser && (rawReady || readyUidRef.current === uid));

  return { ...masterDir, ready, memberships, pendingInvites };
}
