import { useState } from 'react';
import { Check, LogOut, ShieldAlert, X } from 'lucide-react';
import { WORKSPACE_ROLE_LABELS } from '@/src/utils/ledger';
import type { WorkspaceInvite } from '@/src/types/ledger';

interface InviteGatePageProps {
  userEmail: string;
  pendingInvites: WorkspaceInvite[];
  onAcceptInvite: (invite: WorkspaceInvite) => Promise<void>;
  onDeclineInvite: (inviteId: string) => Promise<void>;
  onSignOut: () => Promise<void>;
}

/**
 * Tela exibida após login quando o usuário ainda não pertence a nenhuma empresa.
 * Permite aceitar/recusar convites pendentes ou trocar de conta.
 */
export function InviteGatePage({
  userEmail,
  pendingInvites,
  onAcceptInvite,
  onDeclineInvite,
  onSignOut,
}: InviteGatePageProps) {
  const [inviteActionError, setInviteActionError] = useState<string | null>(null);
  const [processingInviteId, setProcessingInviteId] = useState<string | null>(null);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between gap-4">
        <span className="font-display text-lg font-bold tracking-tight text-slate-900">ContaCerta</span>
        <div className="flex items-center gap-3 min-w-0">
          <span className="hidden sm:inline text-xs text-slate-500 truncate">{userEmail}</span>
          <button
            type="button"
            onClick={() => void onSignOut()}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sair da conta
          </button>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-lg bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-sm space-y-5">
          {pendingInvites.length > 0 ? (
            <>
              <div className="space-y-1">
                <h1 className="text-xl font-bold tracking-tight text-slate-900">Convite de acesso encontrado</h1>
                <p className="text-sm text-slate-600">
                  Você possui {pendingInvites.length === 1 ? 'um convite pendente' : `${pendingInvites.length} convites pendentes`} para a conta{' '}
                  <span className="font-mono text-xs text-slate-900">{userEmail}</span>.
                </p>
              </div>

              {inviteActionError && (
                <div className="p-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg">
                  {inviteActionError}
                </div>
              )}

              <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl px-4">
                {pendingInvites.map((invite) => {
                  const isBusy = processingInviteId === invite.id;
                  return (
                    <div key={invite.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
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
                          onClick={async () => {
                            setInviteActionError(null);
                            setProcessingInviteId(invite.id);
                            try {
                              await onDeclineInvite(invite.id);
                            } catch (err) {
                              setInviteActionError(err instanceof Error ? err.message : 'Erro ao recusar convite.');
                            } finally {
                              setProcessingInviteId(null);
                            }
                          }}
                          className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg disabled:opacity-60"
                        >
                          <X className="w-3.5 h-3.5" />
                          Recusar
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={async () => {
                            setInviteActionError(null);
                            setProcessingInviteId(invite.id);
                            try {
                              await onAcceptInvite(invite);
                            } catch (err) {
                              setInviteActionError(err instanceof Error ? err.message : 'Erro ao aceitar convite.');
                            } finally {
                              setProcessingInviteId(null);
                            }
                          }}
                          className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg disabled:opacity-60"
                        >
                          <Check className="w-3.5 h-3.5" />
                          {isBusy ? 'Confirmando...' : 'Aceitar Acesso'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            <>
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-800 flex items-center justify-center shrink-0">
                  <ShieldAlert className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <h1 className="text-xl font-bold tracking-tight text-slate-900">
                    Acesso restrito a usuários convidados
                  </h1>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    A conta <span className="font-mono text-xs text-slate-900">{userEmail}</span> ainda não possui convite ativo em nenhuma empresa.
                  </p>
                </div>
              </div>

              <p className="text-xs text-slate-500 leading-relaxed">
                Solicite ao administrador responsável ou ao usuário Master que envie um convite para o seu e-mail Google acima. Assim que o convite for criado, recarregue esta tela para aceitar o acesso.
              </p>

              <button
                type="button"
                onClick={() => void onSignOut()}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-xl transition-colors"
              >
                <LogOut className="w-4 h-4" />
                Sair e trocar de conta
              </button>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
