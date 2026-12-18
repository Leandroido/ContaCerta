import { Check, X } from 'lucide-react';
import type { WorkspaceInvite } from '@/src/types/ledger';
import { WORKSPACE_ROLE_LABELS } from '@/src/utils/ledger';

interface PendingInvitesCardProps {
  pendingInvites: WorkspaceInvite[];
  onAcceptInvite: (invite: WorkspaceInvite) => Promise<void>;
  onDeclineInvite: (inviteId: string) => Promise<void>;
  onError: (message: string | null) => void;
}

/** Exibe convites recebidos pelo usuário com ações para aceitar ou recusar acesso. */
export function PendingInvitesCard({
  pendingInvites,
  onAcceptInvite,
  onDeclineInvite,
  onError,
}: PendingInvitesCardProps) {
  if (pendingInvites.length === 0) return null;

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
      <div>
        <h2 className="text-base font-semibold text-slate-900">Convites recebidos para você</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Aceite um convite abaixo para acessar os dados compartilhados de outra empresa.
        </p>
      </div>
      <div className="divide-y divide-slate-100">
        {pendingInvites.map((invite) => (
          <div key={invite.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-slate-900">{invite.workspaceName}</p>
              <p className="text-xs text-slate-500">
                Convidado por {invite.invitedByEmail} · Perfil: {WORKSPACE_ROLE_LABELS[invite.role]}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  onError(null);
                  void onDeclineInvite(invite.id).catch((err) => {
                    onError(err instanceof Error ? err.message : 'Não foi possível recusar o convite.');
                  });
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg whitespace-nowrap"
              >
                <X className="w-3.5 h-3.5 shrink-0" />
                Recusar
              </button>
              <button
                type="button"
                onClick={() => {
                  onError(null);
                  void onAcceptInvite(invite).catch((err) => {
                    onError(err instanceof Error ? err.message : 'Não foi possível aceitar o convite.');
                  });
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg whitespace-nowrap"
              >
                <Check className="w-3.5 h-3.5 shrink-0" />
                Aceitar Acesso
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
