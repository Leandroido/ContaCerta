import React from 'react';
import { Building2, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import { BLUEPRINT_LIMITS } from '@/src/utils/ledger';
import type { UserMembership, Workspace } from '@/src/types/ledger';

interface MasterWorkspacesPanelProps {
  currentUserEmail: string;
  activeWorkspace: Workspace | null;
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
  onSelectWorkspace: (workspaceId: string) => void;
  onCreateCompany: (e: React.FormEvent) => Promise<void>;
  onDeleteCompany: (workspaceId: string, workspaceName: string) => Promise<void>;
}

/**
 * Painel exclusivo do usuário Master para criar, abrir e excluir empresas da plataforma.
 */
export function MasterWorkspacesPanel(props: MasterWorkspacesPanelProps) {
  const {
    currentUserEmail, activeWorkspace, memberships, newCompanyName, setNewCompanyName,
    newCompanyPixKey, setNewCompanyPixKey, creatingCompany, createCompanyError,
    createCompanySuccess, confirmDeleteWorkspaceId, setConfirmDeleteWorkspaceId,
    deletingWorkspaceId, deleteCompanyError, setDeleteCompanyError,
    deleteCompanySuccess, onSelectWorkspace, onCreateCompany, onDeleteCompany,
  } = props;
  return (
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
            type="text" required maxLength={BLUEPRINT_LIMITS.WORKSPACE_NAME_MAX}
            value={newCompanyName} onChange={(e) => setNewCompanyName(e.target.value)}
            placeholder="Nome da empresa (ex.: Empório Bom Preço)"
            className="sm:col-span-5 min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
          <input
            type="text" maxLength={BLUEPRINT_LIMITS.WORKSPACE_PIX_KEY_MAX}
            value={newCompanyPixKey} onChange={(e) => setNewCompanyPixKey(e.target.value)}
            placeholder="Chave Pix (opcional)"
            className="sm:col-span-5 min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
          <button
            type="submit" disabled={creatingCompany}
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
          <h2 className="text-sm font-semibold text-slate-900">Empresas cadastradas ({memberships.length})</h2>
          {deleteCompanySuccess && <p className="text-xs text-emerald-700">{deleteCompanySuccess}</p>}
          {deleteCompanyError && <p className="text-xs text-red-700">{deleteCompanyError}</p>}
          <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
            {memberships.map((ws) => {
              const isActiveWs = activeWorkspace?.id === ws.workspaceId;
              const isConfirming = confirmDeleteWorkspaceId === ws.workspaceId;
              const isDeleting = deletingWorkspaceId === ws.workspaceId;
              return (
                <div key={ws.workspaceId} className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">
                      {ws.workspaceName}
                      {isActiveWs && <span className="ml-2 text-xs font-normal text-emerald-700">(Ativa)</span>}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {!isActiveWs && !isConfirming && (
                      <button
                        type="button" onClick={() => onSelectWorkspace(ws.workspaceId)}
                        className="min-h-[36px] px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg whitespace-nowrap"
                      >
                        Abrir
                      </button>
                    )}
                    {isConfirming ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs text-red-700 font-medium">Apagar todos os dados?</span>
                        <button
                          type="button" disabled={isDeleting}
                          onClick={() => void onDeleteCompany(ws.workspaceId, ws.workspaceName)}
                          className="min-h-[36px] px-3 py-1.5 text-xs font-medium text-white bg-red-700 hover:bg-red-800 rounded-lg disabled:opacity-60 whitespace-nowrap"
                        >
                          {isDeleting ? 'Excluindo...' : 'Confirmar'}
                        </button>
                        <button
                          type="button" disabled={isDeleting}
                          onClick={() => setConfirmDeleteWorkspaceId(null)}
                          className="min-h-[36px] px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg whitespace-nowrap"
                        >
                          Cancelar
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => { setDeleteCompanyError(null); setConfirmDeleteWorkspaceId(ws.workspaceId); }}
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
  );
}
