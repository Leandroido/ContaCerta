import { useCallback, useEffect, useRef, useState } from 'react';
import type { MutableRefObject } from 'react';
import { setErrorLogContext } from '@/src/services/errorLogService';
import { getWorkspaceLogo, isValidLogoDataUrl } from '@/src/services/logoService';
import {
  migrateLocalLogoToCloud,
  saveCloudWorkspaceLogo,
  subscribeActiveWorkspaceBundle,
} from '@/src/services/workspaceService';
import type { Workspace, WorkspaceMember, WorkspaceRole } from '@/src/types/ledger';

interface UseActiveWorkspaceBundleParams {
  ready: boolean;
  uid: string | null;
  userEmail: string | null;
  workspaceId: string | null;
  deletingWorkspaceIdsRef: MutableRefObject<Set<string>>;
  onListenerError: (err: Error) => void;
}

/** Mantém assinatura de dados, membros, logotipo em nuvem e migração automática de logo local do workspace ativo. */
export function useActiveWorkspaceBundle(params: UseActiveWorkspaceBundleParams) {
  const { ready, uid, userEmail, workspaceId, deletingWorkspaceIdsRef, onListenerError } = params;
  const [activeWorkspace, setActiveWorkspace] = useState<Workspace | null>(null);
  const [workspaceLogo, setWorkspaceLogo] = useState<string | null>(null);
  const [logoSaving, setLogoSaving] = useState(false);
  const [members, setMembers] = useState<WorkspaceMember[]>([]);
  const [missingCloudLogoWsId, setMissingCloudLogoWsId] = useState<string | null>(null);
  const migratedLogoWorkspacesRef = useRef<Set<string>>(new Set());
  const deletingIdsRef = useRef(deletingWorkspaceIdsRef);
  deletingIdsRef.current = deletingWorkspaceIdsRef;
  const onListenerErrorRef = useRef(onListenerError);
  onListenerErrorRef.current = onListenerError;

  useEffect(() => {
    setErrorLogContext({ workspaceId, uid, email: userEmail });
  }, [workspaceId, uid, userEmail]);

  useEffect(() => {
    if (!ready || !uid || !workspaceId) {
      setActiveWorkspace(null);
      setWorkspaceLogo(null);
      setMissingCloudLogoWsId(null);
      setMembers([]);
      return;
    }
    let cancelled = false;
    const unsub = subscribeActiveWorkspaceBundle(workspaceId, {
      onWorkspace: (ws) => !cancelled && setActiveWorkspace(ws),
      onMembers: (list) => !cancelled && setMembers(list),
      onLogo: (logoUrl, missingCloudLogo) => {
        if (cancelled) return;
        setMissingCloudLogoWsId(missingCloudLogo ? workspaceId : null);
        setWorkspaceLogo(logoUrl);
      },
      onError: (err) => {
        if (cancelled || deletingIdsRef.current.current.has(workspaceId)) return;
        onListenerErrorRef.current(err);
      },
    });
    return () => {
      cancelled = true;
      unsub();
    };
  }, [ready, uid, workspaceId]);

  const migrateMissingLogoIfAdmin = useCallback(
    (activeRole: WorkspaceRole) => {
      if (!ready || !uid || !workspaceId || activeRole !== 'admin') return;
      if (missingCloudLogoWsId !== workspaceId) return;
      if (migratedLogoWorkspacesRef.current.has(workspaceId)) return;
      const localLogo = getWorkspaceLogo(workspaceId);
      if (!localLogo || !isValidLogoDataUrl(localLogo)) return;

      migratedLogoWorkspacesRef.current.add(workspaceId);
      void migrateLocalLogoToCloud(uid, workspaceId, localLogo).catch(() => undefined);
    },
    [ready, uid, workspaceId, missingCloudLogoWsId]
  );

  const saveWorkspaceLogo = useCallback(
    async (dataUrl: string | null): Promise<void> => {
      if (!uid || !workspaceId) throw new Error('Empresa não carregada.');
      setLogoSaving(true);
      try {
        await saveCloudWorkspaceLogo(uid, workspaceId, dataUrl);
        setWorkspaceLogo(dataUrl);
      } finally {
        setLogoSaving(false);
      }
    },
    [uid, workspaceId]
  );

  return { activeWorkspace, workspaceLogo, logoSaving, members, saveWorkspaceLogo, migrateMissingLogoIfAdmin };
}
