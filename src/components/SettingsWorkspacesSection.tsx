import React from 'react';
import { Building2, ImagePlus, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import { getCompanyInitials } from '@/src/services/logoService';
import { BLUEPRINT_LIMITS, WORKSPACE_ROLE_LABELS } from '@/src/utils/ledger';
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
export function SettingsWorkspacesSection({
  currentUserEmail,
  isMaster,
  isAdmin,
  activeWorkspace,
  workspaceLogo,
  logoSaving,
  activeRole,
  memberships,
  newCompanyName,
  setNewCompanyName,
  newCompanyPixKey,
  setNewCompanyPixKey,
  creatingCompany,
  createCompanyError,
  createCompanySuccess,
  confirmDeleteWorkspaceId,
  setConfirmDeleteWorkspaceId,
  deletingWorkspaceId,
  deleteCompanyError,
  setDeleteCompanyError,
  deleteCompanySuccess,
  companyName,
  setCompanyName,
  companyPixKey,
  setCompanyPixKey,
  savingName,
  nameFeedback,
  logoError,
  logoSuccess,
  logoInputRef,
  onSelectWorkspace,
  onCreateCompany,
  onDeleteCompany,
  onSaveName,
  onLogoFileChange,
  onRemoveLogo,
}: SettingsWorkspacesSectionProps) {
  return (
    <>
      {isMaster && (
        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-4">
          <div className="flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-slate-900 shrink-0 mt-0.5" />
            <div className="space-y-1 text-sm">
              <p className="font-semibold text-slate-900">Empresas da Plataforma (Master)</p>
              <p className="text-slate-600">
                Conectado como usuário Master (
                <span className="font-mono text-xs">{currentUserEmail || 'usuário autenticado'}</span>).
                Crie, abra ou remova empresas abaixo.
              </p>
            </div>
          </div>

          <form onSubmit={onCreateCompany} className="pt-4 border-t border-slate-100 space-y-3">
            <div className="flex items-center gap-2">
              <Building2 className="w-4 h-4 text-slate-700" />
              <h2 className="text-sm font-semibold text-slate-900">Criar nova empresa</h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
              <input
                type="text"
                required
                maxLength={BLUEPRINT_LIMITS.WORKSPACE_NAME_MAX}
                value={newCompanyName}
                onChange={(e) => setNewCompanyName(e.target.value)}
                placeholder="Nome da empresa (ex.: Empório Bom Preço)"
                className="sm:col-span-5 min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
              <input
                type="text"
                maxLength={BLUEPRINT_LIMITS.WORKSPACE_PIX_KEY_MAX}
                value={newCompanyPixKey}
                onChange={(e) => setNewCompanyPixKey(e.target.value)}
                placeholder="Chave Pix (opcional)"
                className="sm:col-span-5 min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
              <button
                type="submit"
                disabled={creatingCompany}
                className="sm:col-span-2 min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap disabled:opacity-60"
              >
                <Plus className="w-4 h-4 shrink-0" />
                {creatingCompany ? 'Criando...' : 'Criar Empresa'}
              </button>
            </div>
            {createCompanySuccess && <p className="text-xs text-emerald-700">{createCompanySuccess}</p>}
            {createCompanyError && <p className="text-xs text-red-700">{createCompanyError}</p>}
          </form>

          {memberships.length > 0 && (
            <div className="pt-4 border-t border-slate-100 space-y-3">
              <h2 className="text-sm font-semibold text-slate-900">
                Empresas cadastradas ({memberships.length})
              </h2>
              {deleteCompanySuccess && <p className="text-xs text-emerald-700">{deleteCompanySuccess}</p>}
              {deleteCompanyError && <p className="text-xs text-red-700">{deleteCompanyError}</p>}
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                {memberships.map((ws) => {
                  const isActiveWs = activeWorkspace?.id === ws.workspaceId;
                  const isConfirming = confirmDeleteWorkspaceId === ws.workspaceId;
                  const isDeleting = deletingWorkspaceId === ws.workspaceId;
                  return (
                    <div
                      key={ws.workspaceId}
                      className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 truncate">
                          {ws.workspaceName}
                          {isActiveWs && (
                            <span className="ml-2 text-xs font-normal text-emerald-700">(Ativa)</span>
                          )}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {!isActiveWs && !isConfirming && (
                          <button
                            type="button"
                            onClick={() => onSelectWorkspace(ws.workspaceId)}
                            className="min-h-[36px] px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg whitespace-nowrap"
                          >
                            Abrir
                          </button>
                        )}
                        {isConfirming ? (
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs text-red-700 font-medium">Apagar todos os dados?</span>
                            <button
                              type="button"
                              disabled={isDeleting}
                              onClick={() => void onDeleteCompany(ws.workspaceId, ws.workspaceName)}
                              className="min-h-[36px] px-3 py-1.5 text-xs font-medium text-white bg-red-700 hover:bg-red-800 rounded-lg disabled:opacity-60 whitespace-nowrap"
                            >
                              {isDeleting ? 'Excluindo...' : 'Confirmar'}
                            </button>
                            <button
                              type="button"
                              disabled={isDeleting}
                              onClick={() => setConfirmDeleteWorkspaceId(null)}
                              className="min-h-[36px] px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg whitespace-nowrap"
                            >
                              Cancelar
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setDeleteCompanyError(null);
                              setConfirmDeleteWorkspaceId(ws.workspaceId);
                            }}
                            aria-label={`Excluir empresa ${ws.workspaceName}`}
                            className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-lg whitespace-nowrap"
                          >
                            <Trash2 className="w-3.5 h-3.5 shrink-0" />
                            Excluir empresa
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {!activeWorkspace ? (
        <div className="bg-white border border-slate-200 rounded-xl p-6 text-center space-y-2">
          <p className="text-sm font-semibold text-slate-900">Nenhuma empresa ativa no momento</p>
          <p className="text-xs text-slate-500">
            Crie ou selecione uma empresa para configurar dados fiscais/Pix, cadastros auxiliares e backups.
          </p>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <form onSubmit={onSaveName} className="space-y-4">
              <div className="space-y-3">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Nome da empresa ativa</label>
                  <input
                    type="text"
                    required
                    disabled={!isAdmin}
                    maxLength={BLUEPRINT_LIMITS.WORKSPACE_NAME_MAX}
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg disabled:bg-slate-50 disabled:text-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Chave Pix da empresa</label>
                  <input
                    type="text"
                    disabled={!isAdmin}
                    maxLength={BLUEPRINT_LIMITS.WORKSPACE_PIX_KEY_MAX}
                    value={companyPixKey}
                    onChange={(e) => setCompanyPixKey(e.target.value)}
                    placeholder="CPF, CNPJ, e-mail, telefone ou chave aleatória"
                    className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg disabled:bg-slate-50 disabled:text-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                  <p className="text-xs text-slate-500 mt-1">
                    Exibida no relatório de saldo devedor e nas cobranças enviadas pelo WhatsApp.
                  </p>
                </div>

                {isAdmin && (
                  <div className="flex items-center gap-3">
                    <button
                      type="submit"
                      disabled={savingName}
                      className="min-h-[44px] sm:min-h-0 px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap disabled:opacity-60"
                    >
                      {savingName ? 'Salvando...' : 'Salvar'}
                    </button>
                    {nameFeedback && <p className="text-xs text-emerald-700 font-medium">{nameFeedback}</p>}
                  </div>
                )}
              </div>

              <div className="pt-2 border-t border-slate-100 space-y-2">
                <label className="block text-sm font-medium text-slate-700">
                  Logo da empresa (salvo na nuvem para toda a equipe)
                </label>
                <div className="flex flex-wrap items-center gap-3">
                  {workspaceLogo ? (
                    <img
                      src={workspaceLogo}
                      alt={activeWorkspace.name}
                      className="h-11 max-w-[140px] w-auto object-contain rounded border border-slate-200 bg-white p-1"
                    />
                  ) : (
                    <div className="w-11 h-11 rounded-lg bg-slate-900 text-white font-display font-bold text-sm flex items-center justify-center shrink-0">
                      {getCompanyInitials(activeWorkspace.name || 'Empresa')}
                    </div>
                  )}

                  {isAdmin && (
                    <>
                      <input
                        ref={logoInputRef}
                        type="file"
                        accept="image/*"
                        onChange={onLogoFileChange}
                        className="hidden"
                      />
                      <button
                        type="button"
                        disabled={logoSaving}
                        onClick={() => logoInputRef.current?.click()}
                        className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg disabled:opacity-60 whitespace-nowrap"
                      >
                        <ImagePlus className="w-3.5 h-3.5 shrink-0" />
                        {logoSaving ? 'Salvando na nuvem...' : workspaceLogo ? 'Trocar logo' : 'Enviar logo'}
                      </button>
                      {workspaceLogo && (
                        <button
                          type="button"
                          disabled={logoSaving}
                          onClick={() => void onRemoveLogo()}
                          className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-lg disabled:opacity-60 whitespace-nowrap"
                        >
                          <Trash2 className="w-3.5 h-3.5 shrink-0" />
                          Remover
                        </button>
                      )}
                    </>
                  )}
                </div>
                {logoSuccess && <p className="text-xs text-emerald-700">{logoSuccess}</p>}
                {logoError && <p className="text-xs text-red-700">{logoError}</p>}
              </div>
            </form>

            <div className="space-y-3">
              <label className="block text-sm font-medium text-slate-700">
                Empresas disponíveis ({memberships.length})
              </label>
              <select
                value={activeWorkspace.id}
                onChange={(e) => onSelectWorkspace(e.target.value)}
                className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
              >
                {memberships.map((m) => (
                  <option key={m.workspaceId} value={m.workspaceId}>
                    {m.workspaceName} ({WORKSPACE_ROLE_LABELS[m.role]})
                  </option>
                ))}
              </select>
              <p className="text-xs text-slate-500">
                Seu perfil nesta empresa:{' '}
                <span className="font-medium text-slate-900">{WORKSPACE_ROLE_LABELS[activeRole]}</span>
              </p>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
