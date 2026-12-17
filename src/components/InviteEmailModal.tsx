import React, { useEffect } from 'react';
import { Check, Copy, Send, X } from 'lucide-react';
import type { WorkspaceInvite } from '@/src/types/ledger';
import type { InviteEmailDraft } from '@/src/utils/inviteEmail';

interface InviteEmailModalProps {
  invite: WorkspaceInvite | null;
  draft: InviteEmailDraft | null;
  emailSendError: string | null;
  sendingEmail: boolean;
  copiedInviteId: string | null;
  hasGmailAccess: boolean;
  onClose: () => void;
  onCopy: (invite: WorkspaceInvite) => Promise<void>;
  onConfirmSendGmail: () => Promise<void>;
}

/**
 * Modal de confirmação e prévia de envio do convite de equipe via Gmail.
 * Suporta fechamento via teclado (tecla Escape).
 */
export function InviteEmailModal({
  invite,
  draft,
  emailSendError,
  sendingEmail,
  copiedInviteId,
  hasGmailAccess,
  onClose,
  onCopy,
  onConfirmSendGmail,
}: InviteEmailModalProps) {
  useEffect(() => {
    if (!invite || !draft) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && !sendingEmail) {
        onClose();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [invite, draft, sendingEmail, onClose]);

  if (!invite || !draft) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/50">
      <div className="bg-white border border-slate-200 rounded-t-2xl sm:rounded-xl w-full max-w-lg p-5 sm:p-6 space-y-4 max-h-[92dvh] overflow-y-auto pb-safe">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Confirmar envio de e-mail via Gmail</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              O convite já está ativo no sistema. Confirme abaixo se deseja disparar o e-mail usando sua conta Gmail.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {emailSendError && (
          <div className="p-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg">
            {emailSendError}
          </div>
        )}

        <div className="border border-slate-200 rounded-lg bg-slate-50 p-4 space-y-2 text-xs">
          <div>
            <span className="text-slate-500">Para: </span>
            <span className="font-mono font-medium text-slate-900">{draft.to}</span>
          </div>
          <div>
            <span className="text-slate-500">Assunto: </span>
            <span className="font-medium text-slate-900">{draft.subject}</span>
          </div>
          <pre className="pt-2 border-t border-slate-200 text-xs text-slate-700 whitespace-pre-wrap font-sans leading-relaxed">
            {draft.body}
          </pre>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
          <button
            type="button"
            onClick={() => void onCopy(invite)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg whitespace-nowrap"
          >
            {copiedInviteId === invite.id ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                Texto e link copiados
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 shrink-0" />
                Copiar link e texto
              </>
            )}
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={sendingEmail}
              onClick={onClose}
              className="px-3.5 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg whitespace-nowrap"
            >
              Agora não
            </button>
            <button
              type="button"
              disabled={sendingEmail}
              onClick={() => void onConfirmSendGmail()}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg disabled:opacity-60 whitespace-nowrap"
            >
              <Send className="w-4 h-4 shrink-0" />
              {sendingEmail
                ? 'Enviando...'
                : hasGmailAccess
                  ? 'Confirmar e Enviar'
                  : 'Conectar Gmail e Enviar'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
