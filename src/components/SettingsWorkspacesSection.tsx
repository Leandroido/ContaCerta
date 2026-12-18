import React from 'react';
import { ActiveWorkspaceDetailsCard } from '@/src/components/settings/workspaces/ActiveWorkspaceDetailsCard';
import { MasterWorkspacesPanel } from '@/src/components/settings/workspaces/MasterWorkspacesPanel';
import type { UserMembership, Workspace, WorkspaceRole } from '@/src/types/ledger';

interface SettingsWorkspacesSectionProps {
  currentUserEmail: string;
  isMaster: boolean;
  isAdmin: boolean;
  activeWorkspace: Workspace | null;
  workspaceLogo: string | null;
  logoSaving: boolean;
  activeRole: WorkspaceRole;
  memberships: UserMembership[];
  newCompanyName: string;
  setNewCompanyName: (value: string) => void;
  newCompanyPixKey: string;
  setNewCompanyPixKey: (value: string) => void;
  creatingCompany: boolean;
  createCompanyError: string | null;
  createCompanySuccess: string | null;
  confirmDeleteWorkspaceId: string | null;
  setConfirmDeleteWorkspaceId: (id: string | null) => void;
  deletingWorkspaceId: string | null;
  deleteCompanyError: string | null;
  setDeleteCompanyError: (err: string | null) => void;
  deleteCompanySuccess: string | null;
  companyName: string;
  setCompanyName: (value: string) => void;
  companyPixKey: string;
  setCompanyPixKey: (value: string) => void;
  savingName: boolean;
  nameFeedback: string | null;
  logoError: string | null;
  logoSuccess: string | null;
  logoInputRef: React.RefObject<HTMLInputElement | null>;
  onSelectWorkspace: (workspaceId: string) => void;
  onCreateCompany: (e: React.FormEvent) => Promise<void>;
  onDeleteCompany: (workspaceId: string, workspaceName: string) => Promise<void>;
  onSaveName: (e: React.FormEvent) => Promise<void>;
  onLogoFileChange: (e: React.ChangeEvent<HTMLInputElement>) => Promise<void>;
  onRemoveLogo: () => Promise<void>;
}

/**
 * Seção de criação/remoção de empresas (Master) e dados cadastrais, Pix e logotipo da empresa ativa.
 */
export function SettingsWorkspacesSection(props: SettingsWorkspacesSectionProps) {
  const {
    currentUserEmail, isMaster, isAdmin, activeWorkspace, workspaceLogo, logoSaving,
    activeRole, memberships, newCompanyName, setNewCompanyName, newCompanyPixKey,
    setNewCompanyPixKey, creatingCompany, createCompanyError, createCompanySuccess,
    confirmDeleteWorkspaceId, setConfirmDeleteWorkspaceId, deletingWorkspaceId,
    deleteCompanyError, setDeleteCompanyError, deleteCompanySuccess, companyName,
    setCompanyName, companyPixKey, setCompanyPixKey, savingName, nameFeedback,
    logoError, logoSuccess, logoInputRef, onSelectWorkspace, onCreateCompany,
    onDeleteCompany, onSaveName, onLogoFileChange, onRemoveLogo,
  } = props;

  return (
    <>
      {isMaster && (
        <MasterWorkspacesPanel
          currentUserEmail={currentUserEmail} activeWorkspace={activeWorkspace}
          memberships={memberships} newCompanyName={newCompanyName}
          setNewCompanyName={setNewCompanyName} newCompanyPixKey={newCompanyPixKey}
          setNewCompanyPixKey={setNewCompanyPixKey} creatingCompany={creatingCompany}
          createCompanyError={createCompanyError} createCompanySuccess={createCompanySuccess}
          confirmDeleteWorkspaceId={confirmDeleteWorkspaceId}
          setConfirmDeleteWorkspaceId={setConfirmDeleteWorkspaceId}
          deletingWorkspaceId={deletingWorkspaceId} deleteCompanyError={deleteCompanyError}
          setDeleteCompanyError={setDeleteCompanyError} deleteCompanySuccess={deleteCompanySuccess}
          onSelectWorkspace={onSelectWorkspace} onCreateCompany={onCreateCompany}
          onDeleteCompany={onDeleteCompany}
        />
      )}

      {!activeWorkspace ? (
        <div className="bg-white border border-slate-200 rounded-xl p-6 text-center space-y-2">
          <p className="text-sm font-semibold text-slate-900">Nenhuma empresa ativa no momento</p>
          <p className="text-xs text-slate-500">
            Crie ou selecione uma empresa para configurar dados fiscais/Pix, cadastros auxiliares e backups.
          </p>
        </div>
      ) : (
        <ActiveWorkspaceDetailsCard
          activeWorkspace={activeWorkspace} activeRole={activeRole} isAdmin={isAdmin}
          memberships={memberships} companyName={companyName} setCompanyName={setCompanyName}
          companyPixKey={companyPixKey} setCompanyPixKey={setCompanyPixKey}
          savingName={savingName} nameFeedback={nameFeedback} workspaceLogo={workspaceLogo}
          logoSaving={logoSaving} logoError={logoError} logoSuccess={logoSuccess}
          logoInputRef={logoInputRef} onSelectWorkspace={onSelectWorkspace}
          onSaveName={onSaveName} onLogoFileChange={onLogoFileChange} onRemoveLogo={onRemoveLogo}
        />
      )}
    </>
  );
}
