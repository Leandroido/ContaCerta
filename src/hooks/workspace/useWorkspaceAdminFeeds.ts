import { useEffect, useRef, useState } from 'react';
import type { MutableRefObject } from 'react';
import { subscribeCloudErrorLogs, subscribeSentInvites } from '@/src/services/workspaceService';
import type { AppErrorLogEntry, WorkspaceInvite, WorkspaceRole } from '@/src/types/ledger';

interface UseWorkspaceAdminFeedsParams {
  ready: boolean;
  uid: string | null;
  workspaceId: string | null;
  activeRole: WorkspaceRole;
  isMaster: boolean;
  deletingWorkspaceIdsRef: MutableRefObject<Set<string>>;
  onListenerError: (err: Error) => void;
}

/** Assina convites enviados e logs de erro na nuvem restritos a administradores e usuários Master. */
export function useWorkspaceAdminFeeds(params: UseWorkspaceAdminFeedsParams) {
  const { ready, uid, workspaceId, activeRole, isMaster, deletingWorkspaceIdsRef, onListenerError } = params;
  const [sentInvites, setSentInvites] = useState<WorkspaceInvite[]>([]);
  const [cloudErrorLogs, setCloudErrorLogs] = useState<AppErrorLogEntry[]>([]);
  const deletingIdsRef = useRef(deletingWorkspaceIdsRef);
  deletingIdsRef.current = deletingWorkspaceIdsRef;
  const onListenerErrorRef = useRef(onListenerError);
  onListenerErrorRef.current = onListenerError;

  useEffect(() => {
    if (!ready || !uid || !workspaceId || activeRole !== 'admin') {
      setSentInvites([]);
      return;
    }
    let cancelled = false;
    const unsub = subscribeSentInvites(
      workspaceId,
      uid,
      isMaster,
      (list) => !cancelled && setSentInvites(list),
      (err) => !cancelled && onListenerErrorRef.current(err)
    );
    return () => {
      cancelled = true;
      unsub();
    };
  }, [ready, uid, workspaceId, activeRole, isMaster]);

  useEffect(() => {
    if (!ready || !uid || !workspaceId || (activeRole !== 'admin' && !isMaster)) {
      setCloudErrorLogs([]);
      return;
    }
    let cancelled = false;
    const unsub = subscribeCloudErrorLogs(
      workspaceId,
      (list) => !cancelled && setCloudErrorLogs(list),
      (err) => {
        if (!cancelled && !deletingIdsRef.current.current.has(workspaceId)) {
          onListenerErrorRef.current(err);
        }
      }
    );
    return () => {
      cancelled = true;
      unsub();
    };
  }, [ready, uid, workspaceId, activeRole, isMaster]);

  return { sentInvites, cloudErrorLogs, setCloudErrorLogs };
}
