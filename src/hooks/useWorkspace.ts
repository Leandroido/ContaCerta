import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '@/src/context/AuthContext';
import { useActiveWorkspaceBundle } from '@/src/hooks/workspace/useActiveWorkspaceBundle';
import { usePlatformAdminActions } from '@/src/hooks/workspace/usePlatformAdminActions';
import { useWorkspaceAdminFeeds } from '@/src/hooks/workspace/useWorkspaceAdminFeeds';
import { useWorkspaceDirectorySubscriptions } from '@/src/hooks/workspace/useWorkspaceDirectorySubscriptions';
import { useWorkspaceLifecycleActions } from '@/src/hooks/workspace/useWorkspaceLifecycleActions';
import { useWorkspaceSelection } from '@/src/hooks/workspace/useWorkspaceSelection';
import { useWorkspaceTeamActions } from '@/src/hooks/workspace/useWorkspaceTeamActions';
import type { WorkspaceRole } from '@/src/types/ledger';
import { resolveActiveRole } from '@/src/utils/workspaceHelpers';

/**
 * Hook de gerenciamento de empresas (workspaces), membros, convites e logotipo em nuvem.
 * Orquestra os sub-hooks de assinaturas, bundle ativo e mutações preservando a API pública.
 */
export function useWorkspace() {
  const { authReady, user } = useAuth();
  const uid = user?.uid ?? null;
  const userEmailLower = (user?.email ?? '').trim().toLowerCase();
  const [listenerError, setListenerError] = useState<Error | null>(null);
  const deletingWorkspaceIdsRef = useRef<Set<string>>(new Set());
  const onListenerError = useCallback((err: Error) => setListenerError(err), []);

  useEffect(() => {
    if (!authReady || !uid) setListenerError(null);
  }, [authReady, uid]);

  const directory = useWorkspaceDirectorySubscriptions({
    authReady, uid, hasUser: Boolean(user), emailVerified: Boolean(user?.emailVerified),
    userEmail: user?.email, userEmailLower, onListenerError,
  });

  const { availableWorkspaces, resolvedActiveWorkspaceId, setActiveWorkspaceIdState } = useWorkspaceSelection({
    authReady, ready: directory.ready, uid, isMaster: directory.isMaster,
    allWorkspaces: directory.allWorkspaces, memberships: directory.memberships,
  });

  const bundle = useActiveWorkspaceBundle({
    ready: directory.ready, uid, userEmail: user?.email ?? null,
    workspaceId: resolvedActiveWorkspaceId, deletingWorkspaceIdsRef, onListenerError,
  });

  const activeRole: WorkspaceRole = useMemo(
    () => resolveActiveRole({
      uid, workspaceId: resolvedActiveWorkspaceId, activeWorkspaceOwnerId: bundle.activeWorkspace?.ownerId,
      isMaster: directory.isMaster, members: bundle.members, availableWorkspaces,
    }),
    [uid, resolvedActiveWorkspaceId, bundle.activeWorkspace?.ownerId, directory.isMaster, bundle.members, availableWorkspaces]
  );

  useEffect(() => {
    bundle.migrateMissingLogoIfAdmin(activeRole);
  }, [bundle.migrateMissingLogoIfAdmin, activeRole]);

  const adminFeeds = useWorkspaceAdminFeeds({
    ready: directory.ready, uid, workspaceId: resolvedActiveWorkspaceId,
    activeRole, isMaster: directory.isMaster, deletingWorkspaceIdsRef, onListenerError,
  });

  const lifecycleActions = useWorkspaceLifecycleActions({
    uid, hasUser: Boolean(user), displayName: user?.displayName, userEmailLower,
    isMaster: directory.isMaster, activeWorkspaceId: resolvedActiveWorkspaceId,
    activeWorkspace: bundle.activeWorkspace, activeRole, memberships: directory.memberships,
    availableWorkspaces, deletingWorkspaceIdsRef, setActiveWorkspaceIdState,
    clearLocalCloudErrorLogs: () => adminFeeds.setCloudErrorLogs([]),
  });

  const teamActions = useWorkspaceTeamActions({
    uid, hasUser: Boolean(user), displayName: user?.displayName, userEmailLower,
    activeWorkspaceId: resolvedActiveWorkspaceId, activeWorkspace: bundle.activeWorkspace,
    members: bundle.members, sentInvites: adminFeeds.sentInvites,
    selectWorkspace: lifecycleActions.selectWorkspace,
    clearActiveWorkspaceSelection: () => setActiveWorkspaceIdState(null),
  });

  const platformAdminActions = usePlatformAdminActions(uid, directory.isBaseMaster, directory.platformAdmins);

  if (listenerError) throw listenerError;

  return {
    ready: directory.ready, isMaster: directory.isMaster, isBaseMaster: directory.isBaseMaster,
    platformAdmins: directory.platformAdmins, activeWorkspaceId: resolvedActiveWorkspaceId,
    activeWorkspace: bundle.activeWorkspace, workspaceLogo: bundle.workspaceLogo,
    logoSaving: bundle.logoSaving, activeRole, memberships: availableWorkspaces,
    members: bundle.members, cloudErrorLogs: adminFeeds.cloudErrorLogs,
    pendingInvites: directory.pendingInvites, sentInvites: adminFeeds.sentInvites,
    saveWorkspaceLogo: bundle.saveWorkspaceLogo, ...lifecycleActions, ...teamActions, ...platformAdminActions,
  };
}
