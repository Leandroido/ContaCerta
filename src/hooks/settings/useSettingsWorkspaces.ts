import React, { useEffect, useRef, useState } from 'react';
import { resizeLogoFileToDataUrl } from '@/src/services/logoService';
import type { Workspace } from '@/src/types/ledger';

interface UseSettingsWorkspacesOptions {
  activeWorkspace: Workspace | null;
  onCreateWorkspace: (name: string, pixKey?: string) => Promise<string>;
  onDeleteWorkspace: (workspaceId: string) => Promise<void>;
  onUpdateWorkspaceDetails: (name: string, pixKey: string) => Promise<void>;
  onUpdateWorkspaceLogo: (dataUrl: string | null) => Promise<void>;
}

/**
 * Gerencia estado e ações de empresas (criação, exclusão, edição de dados e logotipo).
 */
export function useSettingsWorkspaces({
  activeWorkspace,
  onCreateWorkspace,
  onDeleteWorkspace,
  onUpdateWorkspaceDetails,
  onUpdateWorkspaceLogo,
}: UseSettingsWorkspacesOptions) {
  const [newCompanyName, setNewCompanyName] = useState('');
  const [newCompanyPixKey, setNewCompanyPixKey] = useState('');
  const [creatingCompany, setCreatingCompany] = useState(false);
  const [createCompanyError, setCreateCompanyError] = useState<string | null>(null);
  const [createCompanySuccess, setCreateCompanySuccess] = useState<string | null>(null);

  const [confirmDeleteWorkspaceId, setConfirmDeleteWorkspaceId] = useState<string | null>(null);
  const [deletingWorkspaceId, setDeletingWorkspaceId] = useState<string | null>(null);
  const [deleteCompanyError, setDeleteCompanyError] = useState<string | null>(null);
  const [deleteCompanySuccess, setDeleteCompanySuccess] = useState<string | null>(null);

  const [companyName, setCompanyName] = useState(activeWorkspace?.name ?? '');
  const [companyPixKey, setCompanyPixKey] = useState(activeWorkspace?.pixKey ?? '');
  const [savingName, setSavingName] = useState(false);
  const [nameFeedback, setNameFeedback] = useState<string | null>(null);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [logoSuccess, setLogoSuccess] = useState<string | null>(null);
  const logoInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setCompanyName(activeWorkspace?.name ?? '');
    setCompanyPixKey(activeWorkspace?.pixKey ?? '');
    setNameFeedback(null);
  }, [activeWorkspace?.id, activeWorkspace?.name, activeWorkspace?.pixKey]);

  async function handleCreateCompany(e: React.FormEvent) {
    e.preventDefault();
    setCreateCompanyError(null); setCreateCompanySuccess(null); setCreatingCompany(true);
    try {
      const createdName = newCompanyName.trim();
      await onCreateWorkspace(createdName, newCompanyPixKey);
      setNewCompanyName(''); setNewCompanyPixKey('');
      setCreateCompanySuccess(`Empresa "${createdName}" criada e selecionada.`);
    } catch (err) {
      setCreateCompanyError(err instanceof Error ? err.message : 'Não foi possível criar a empresa.');
    } finally { setCreatingCompany(false); }
  }

  async function handleDeleteCompany(workspaceId: string, workspaceName: string) {
    setDeleteCompanyError(null); setDeleteCompanySuccess(null); setDeletingWorkspaceId(workspaceId);
    try {
      await onDeleteWorkspace(workspaceId);
      setConfirmDeleteWorkspaceId(null);
      setDeleteCompanySuccess(`Empresa "${workspaceName}" excluída permanentemente.`);
    } catch (err) {
      setDeleteCompanyError(err instanceof Error ? err.message : 'Não foi possível excluir a empresa.');
    } finally { setDeletingWorkspaceId(null); }
  }

  async function handleSaveName(e: React.FormEvent) {
    e.preventDefault();
    setNameFeedback(null); setSavingName(true);
    try {
      await onUpdateWorkspaceDetails(companyName, companyPixKey);
      setNameFeedback('Dados da empresa atualizados.');
    } catch (err) {
      setNameFeedback(err instanceof Error ? err.message : 'Erro ao atualizar dados da empresa.');
    } finally { setSavingName(false); }
  }

  async function handleLogoFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setLogoError(null); setLogoSuccess(null);
    try {
      await onUpdateWorkspaceLogo(await resizeLogoFileToDataUrl(file));
      setLogoSuccess('Logo salvo na nuvem e sincronizado com a equipe.');
    } catch (err) {
      setLogoError(err instanceof Error ? err.message : 'Não foi possível carregar ou salvar a imagem.');
    }
  }

  async function handleRemoveLogo() {
    setLogoError(null); setLogoSuccess(null);
    try {
      await onUpdateWorkspaceLogo(null);
      setLogoSuccess('Logo removido da nuvem.');
    } catch (err) {
      setLogoError(err instanceof Error ? err.message : 'Não foi possível remover o logotipo.');
    }
  }

  return {
    newCompanyName, setNewCompanyName, newCompanyPixKey, setNewCompanyPixKey,
    creatingCompany, createCompanyError, createCompanySuccess,
    confirmDeleteWorkspaceId, setConfirmDeleteWorkspaceId, deletingWorkspaceId,
    deleteCompanyError, setDeleteCompanyError, deleteCompanySuccess,
    companyName, setCompanyName, companyPixKey, setCompanyPixKey,
    savingName, nameFeedback, logoError, logoSuccess, logoInputRef,
    handleCreateCompany, handleDeleteCompany, handleSaveName,
    handleLogoFileChange, handleRemoveLogo,
  };
}
