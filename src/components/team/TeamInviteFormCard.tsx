import type { FormEvent } from 'react';
import { Mail, UserPlus } from 'lucide-react';
import { SentInvitesList } from '@/src/components/team/SentInvitesList';
import type { WorkspaceInvite, WorkspaceRole } from '@/src/types/ledger';

interface TeamInviteFormCardProps {
  workspaceName: string;
  inviteEmail: string;
  setInviteEmail: (value: string) => void;
  inviteRole: Exclude<WorkspaceRole, 'admin'>;
  setInviteRole: (value: Exclude<WorkspaceRole, 'admin'>) => void;
  inviting: boolean;
  inviteError: string | null;
  inviteSuccess: string | null;
  setInviteError: (value: string | null) => void;
  sentInvites: WorkspaceInvite[];
  copiedInviteId: string | null;
  onSubmit: (event: FormEvent) => Promise<void>;
  onOpenEmailModal: (invite: WorkspaceInvite) => void;
  onCopyInviteMessage: (invite: WorkspaceInvite) => Promise<void>;
  onCancelInvite: (inviteId: string) => Promise<void>;
}

/** Formulário de convite por e-mail Google e lista de convites já enviados. */
export function TeamInviteFormCard(props: TeamInviteFormCardProps) {
  const {
    workspaceName,
    inviteEmail,
    setInviteEmail,
    inviteRole,
    setInviteRole,
    inviting,
    inviteError,
    inviteSuccess,
    setInviteError,
    sentInvites,
    copiedInviteId,
    onSubmit,
    onOpenEmailModal,
    onCopyInviteMessage,
    onCancelInvite,
  } = props;

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-4">
      <div>
        <h2 className="text-base font-semibold text-slate-900">Convidar usuário por e-mail Google</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Empresa ativa: <span className="font-medium text-slate-700">{workspaceName}</span>. Crie o convite e envie uma notificação via Gmail ou copie o link direto.
        </p>
      </div>

      {inviteError && (
        <div className="p-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg">{inviteError}</div>
      )}
      {inviteSuccess && (
        <div className="p-3 text-sm text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg">{inviteSuccess}</div>
      )}

      <form onSubmit={onSubmit} className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
        <div className="md:col-span-6">
          <label className="block text-xs font-medium text-slate-600 mb-1">E-mail Google do usuário *</label>
          <div className="relative">
            <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="email"
              required
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="colaborador@gmail.com"
              className="w-full min-h-[44px] sm:min-h-0 pl-9 pr-3 py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>
        </div>

        <div className="md:col-span-3">
          <label className="block text-xs font-medium text-slate-600 mb-1">Permissão</label>
          <select
            value={inviteRole}
            onChange={(e) => setInviteRole(e.target.value as Exclude<WorkspaceRole, 'admin'>)}
            className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
          >
            <option value="operator">Operador (ver e registrar)</option>
            <option value="viewer">Visualizador (somente leitura)</option>
          </select>
        </div>

        <div className="md:col-span-3">
          <button
            type="submit"
            disabled={inviting}
            className="w-full min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap disabled:opacity-60"
          >
            <UserPlus className="w-4 h-4 shrink-0" />
            {inviting ? 'Salvando...' : 'Convidar Usuário'}
          </button>
        </div>
      </form>

      <SentInvitesList
        sentInvites={sentInvites}
        copiedInviteId={copiedInviteId}
        onOpenEmailModal={onOpenEmailModal}
        onCopyInviteMessage={onCopyInviteMessage}
        onCancelInvite={onCancelInvite}
        onError={setInviteError}
      />
    </div>
  );
}
