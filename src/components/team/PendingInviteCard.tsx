import React from 'react';
import { Check, X } from 'lucide-react';
import { WORKSPACE_ROLE_LABELS } from '@/src/utils/ledger';
import type { WorkspaceInvite } from '@/src/types/ledger';

interface PendingInviteCardProps {
  invite: WorkspaceInvite;
  isBusy: boolean;
  onDecline: (invite: WorkspaceInvite) => void;
  onAccept: (invite: WorkspaceInvite) => void;
}

/**
 * Item individual de convite pendente exibido na tela de bloqueio antes do acesso à empresa.
 */
export function PendingInviteCard({
  invite,
  isBusy,
  onDecline,
  onAccept,
}: PendingInviteCardProps) {
  return (
    <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="text-sm font-semibold text-slate-900 truncate">{invite.workspaceName}</p>
        <p className="text-xs text-slate-500 truncate">
          Convidado por {invite.invitedByEmail} · Perfil: {WORKSPACE_ROLE_LABELS[invite.role]}
        </p>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          disabled={isBusy}
          onClick={() => onDecline(invite)}
          className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg disabled:opacity-60"
        >
          <X className="w-3.5 h-3.5" />
          Recusar
        </button>
        <button
          type="button"
          disabled={isBusy}
          onClick={() => onAccept(invite)}
          className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg disabled:opacity-60"
        >
          <Check className="w-3.5 h-3.5" />
          {isBusy ? 'Confirmando...' : 'Aceitar Acesso'}
        </button>
      </div>
    </div>
  );
}
