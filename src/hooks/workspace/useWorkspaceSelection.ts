import { useEffect, useMemo, useState } from 'react';
import { getSavedActiveWorkspaceId } from '@/src/services/workspaceService';
import type { UserMembership, Workspace } from '@/src/types/ledger';
import { resolveActiveWorkspaceId, resolveAvailableWorkspaces } from '@/src/utils/workspaceHelpers';

interface UseWorkspaceSelectionParams {
  authReady: boolean;
  ready: boolean;
  uid: string | null;
  isMaster: boolean;
  allWorkspaces: Workspace[];
  memberships: UserMembership[];
}

/** Resolve a lista consolidada de workspaces disponíveis e sincroniza o workspace ativo selecionado. */
export function useWorkspaceSelection(params: UseWorkspaceSelectionParams) {
  const { authReady, ready, uid, isMaster, allWorkspaces, memberships } = params;
  const [activeWorkspaceIdState, setActiveWorkspaceIdState] = useState<string | null>(null);

  useEffect(() => {
    if (!authReady || !uid) setActiveWorkspaceIdState(null);
  }, [authReady, uid]);

  const availableWorkspaces: UserMembership[] = useMemo(
    () => resolveAvailableWorkspaces(isMaster, allWorkspaces, memberships),
    [isMaster, allWorkspaces, memberships]
  );

  const resolvedActiveWorkspaceId = useMemo(
    () =>
      resolveActiveWorkspaceId(
        ready,
        uid,
        availableWorkspaces,
        activeWorkspaceIdState,
        uid ? getSavedActiveWorkspaceId(uid) : null
      ),
    [ready, uid, availableWorkspaces, activeWorkspaceIdState]
  );

  useEffect(() => {
    if (ready && uid && resolvedActiveWorkspaceId !== activeWorkspaceIdState) {
      setActiveWorkspaceIdState(resolvedActiveWorkspaceId);
    }
  }, [ready, uid, resolvedActiveWorkspaceId, activeWorkspaceIdState]);

  return { availableWorkspaces, resolvedActiveWorkspaceId, setActiveWorkspaceIdState };
}
