import React from 'react';
import { ActiveWorkspaceLogoBlock } from '@/src/components/settings/workspaces/ActiveWorkspaceLogoBlock';
import { BLUEPRINT_LIMITS, WORKSPACE_ROLE_LABELS } from '@/src/utils/ledger';
import type { UserMembership, Workspace, WorkspaceRole } from '@/src/types/ledger';

interface ActiveWorkspaceDetailsCardProps {
  activeWorkspace: Workspace;
  activeRole: WorkspaceRole;
  isAdmin: boolean;
  memberships: UserMembership[];
  companyName: string;
  setCompanyName: (value: string) => void;
  companyPixKey: string;
  setCompanyPixKey: (value: string) => void;
  savingName: boolean;
  nameFeedback: string | null;
  workspaceLogo: string | null;
  logoSaving: boolean;
  logoError: string | null;
  logoSuccess: string | null;
  logoInputRef: React.RefObject<HTMLInputElement | null>;
  onSelectWorkspace: (workspaceId: string) => void;
  onSaveName: (e: React.FormEvent) => Promise<void>;
  onLogoFileChange: (e: React.ChangeEvent<HTMLInputElement>) => Promise<void>;
  onRemoveLogo: () => Promise<void>;
}

/**
 * Cartão de edição de nome, chave Pix, logotipo e troca rápida da empresa ativa.
 */
export function ActiveWorkspaceDetailsCard({
  activeWorkspace,
  activeRole,
  isAdmin,
  memberships,
  companyName,
  setCompanyName,
  companyPixKey,
  setCompanyPixKey,
  savingName,
  nameFeedback,
  workspaceLogo,
  logoSaving,
  logoError,
  logoSuccess,
  logoInputRef,
  onSelectWorkspace,
  onSaveName,
  onLogoFileChange,
  onRemoveLogo,
}: ActiveWorkspaceDetailsCardProps) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form onSubmit={onSaveName} className="space-y-4">
          <div className="space-y-3">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Nome da empresa ativa</label>
              <input
                type="text" required disabled={!isAdmin} maxLength={BLUEPRINT_LIMITS.WORKSPACE_NAME_MAX}
                value={companyName} onChange={(e) => setCompanyName(e.target.value)}
                className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg disabled:bg-slate-50 disabled:text-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Chave Pix da empresa</label>
              <input
                type="text" disabled={!isAdmin} maxLength={BLUEPRINT_LIMITS.WORKSPACE_PIX_KEY_MAX}
                value={companyPixKey} onChange={(e) => setCompanyPixKey(e.target.value)}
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
                  type="submit" disabled={savingName}
                  className="min-h-[44px] sm:min-h-0 px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap disabled:opacity-60"
                >
                  {savingName ? 'Salvando...' : 'Salvar'}
                </button>
                {nameFeedback && <p className="text-xs text-emerald-700 font-medium">{nameFeedback}</p>}
              </div>
            )}
          </div>

          <ActiveWorkspaceLogoBlock
            workspaceName={activeWorkspace.name} workspaceLogo={workspaceLogo}
            logoSaving={logoSaving} isAdmin={isAdmin} logoError={logoError}
            logoSuccess={logoSuccess} logoInputRef={logoInputRef}
            onLogoFileChange={onLogoFileChange} onRemoveLogo={onRemoveLogo}
          />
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
  );
}
