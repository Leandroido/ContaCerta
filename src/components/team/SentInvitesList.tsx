import { Check, Copy, Send } from 'lucide-react';
import type { WorkspaceInvite } from '@/src/types/ledger';
import { WORKSPACE_ROLE_LABELS } from '@/src/utils/ledger';

interface SentInvitesListProps {
  sentInvites: WorkspaceInvite[];
  copiedInviteId: string | null;
  onOpenEmailModal: (invite: WorkspaceInvite) => void;
  onCopyInviteMessage: (invite: WorkspaceInvite) => Promise<void>;
  onCancelInvite: (inviteId: string) => Promise<void>;
  onError: (message: string | null) => void;
}

/** Lista convites pendentes enviados pelo administrador com atalhos de Gmail, cópia e cancelamento. */
export function SentInvitesList({
  sentInvites,
  copiedInviteId,
  onOpenEmailModal,
  onCopyInviteMessage,
  onCancelInvite,
  onError,
}: SentInvitesListProps) {
  if (sentInvites.length === 0) return null;

  return (
    <div className="pt-4 border-t border-slate-200 space-y-2">
      <p className="text-xs font-medium text-slate-500">Convites pendentes ({sentInvites.length})</p>
      <div className="divide-y divide-slate-100">
        {sentInvites.map((inv) => (
          <div
            key={inv.id}
            className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm"
          >
            <div className="min-w-0">
              <span className="font-mono text-xs text-slate-900">{inv.invitedEmail}</span>
              <span className="text-slate-300 mx-2" aria-hidden="true">
                ·
              </span>
              <span className="text-xs text-slate-500">{WORKSPACE_ROLE_LABELS[inv.role]}</span>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onOpenEmailModal(inv)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-md whitespace-nowrap"
              >
                <Send className="w-3.5 h-3.5 shrink-0" />
                Enviar por Gmail
              </button>
              <button
                type="button"
                onClick={() => void onCopyInviteMessage(inv)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md whitespace-nowrap"
              >
                {copiedInviteId === inv.id ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                    Copiado
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 shrink-0" />
                    Copiar convite
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  onError(null);
                  void onCancelInvite(inv.id).catch((err) => {
                    onError(err instanceof Error ? err.message : 'Erro ao cancelar convite.');
                  });
                }}
                className="text-xs text-red-700 hover:underline whitespace-nowrap ml-1"
              >
                Cancelar
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
