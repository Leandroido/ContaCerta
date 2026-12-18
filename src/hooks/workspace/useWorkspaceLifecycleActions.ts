import type { MutableRefObject } from 'react';
import {
  clearCloudErrorLogsRecords,
  clearSavedActiveWorkspaceId,
  createWorkspaceRecord,
  deleteWorkspaceCascadeRecord,
  getSavedActiveWorkspaceId,
  saveActiveWorkspaceId,
  updateWorkspaceDetailsRecord,
} from '@/src/services/workspaceService';
import type { UserMembership, Workspace, WorkspaceRole } from '@/src/types/ledger';

interface UseWorkspaceLifecycleActionsParams {
  uid: string | null;
  hasUser: boolean;
  displayName: string | null | undefined;
  userEmailLower: string;
  isMaster: boolean;
  activeWorkspaceId: string | null;
  activeWorkspace: Workspace | null;
  activeRole: WorkspaceRole;
  memberships: UserMembership[];
  availableWorkspaces: UserMembership[];
  deletingWorkspaceIdsRef: MutableRefObject<Set<string>>;
  setActiveWorkspaceIdState: (workspaceId: string | null) => void;
  clearLocalCloudErrorLogs: () => void;
}

/** Agrupa mutações de ciclo de vida do workspace (seleção, criação, edição, exclusão e logs). */
export function useWorkspaceLifecycleActions(params: UseWorkspaceLifecycleActionsParams) {
  const {
    uid,
    hasUser,
    displayName,
    userEmailLower,
    isMaster,
    activeWorkspaceId,
    activeWorkspace,
    activeRole,
    memberships,
    availableWorkspaces,
    deletingWorkspaceIdsRef,
    setActiveWorkspaceIdState,
    clearLocalCloudErrorLogs,
  } = params;

  function selectWorkspace(workspaceId: string) {
    if (uid) saveActiveWorkspaceId(uid, workspaceId);
    setActiveWorkspaceIdState(workspaceId);
  }

  async function createWorkspace(rawName: string, rawPixKey: string = ''): Promise<string> {
    if (!uid || !hasUser) throw new Error('Usuário não autenticado.');
    if (!isMaster) throw new Error('Apenas o usuário Master pode criar novas empresas.');
    const workspaceId = await createWorkspaceRecord({
      uid,
      userEmailLower,
      displayName,
      rawName,
      rawPixKey,
    });
    selectWorkspace(workspaceId);
    return workspaceId;
  }

  async function updateWorkspaceDetails(nextName: string, nextPixKey: string): Promise<void> {
    if (!uid || !activeWorkspaceId) throw new Error('Espaço de trabalho não carregado.');
    await updateWorkspaceDetailsRecord({
      uid,
      workspaceId: activeWorkspaceId,
      nextName,
      nextPixKey,
      hasOwnMembership: memberships.some((item) => item.workspaceId === activeWorkspaceId),
      activeRole,
    });
  }

  async function renameWorkspace(nextName: string): Promise<void> {
    await updateWorkspaceDetails(nextName, activeWorkspace?.pixKey ?? '');
  }

  async function deleteWorkspace(workspaceId: string): Promise<void> {
    if (!uid || !hasUser) throw new Error('Usuário não autenticado.');
    if (!isMaster) throw new Error('Apenas o usuário Master pode excluir empresas.');
    if (!workspaceId) throw new Error('Empresa inválida.');

    deletingWorkspaceIdsRef.current.add(workspaceId);
    if (getSavedActiveWorkspaceId(uid) === workspaceId) clearSavedActiveWorkspaceId(uid);
    if (activeWorkspaceId === workspaceId) {
      const nextWorkspace = availableWorkspaces.find((item) => item.workspaceId !== workspaceId);
      setActiveWorkspaceIdState(nextWorkspace?.workspaceId ?? null);
    }

    try {
      await deleteWorkspaceCascadeRecord(workspaceId);
    } finally {
      deletingWorkspaceIdsRef.current.delete(workspaceId);
    }
  }

  async function clearCloudErrorLogs(): Promise<void> {
    if (!uid || !activeWorkspaceId) return;
    if (activeRole !== 'admin' && !isMaster) {
      throw new Error('Apenas administradores ou Master podem limpar o histórico de erros na nuvem.');
    }
    await clearCloudErrorLogsRecords(activeWorkspaceId);
    clearLocalCloudErrorLogs();
  }

  return {
    selectWorkspace,
    createWorkspace,
    updateWorkspaceDetails,
    renameWorkspace,
    deleteWorkspace,
    clearCloudErrorLogs,
  };
}
