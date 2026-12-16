import { Check, Copy, Mail, Send, Trash2, UserPlus, X } from 'lucide-react';
import { InviteEmailModal } from '@/src/components/InviteEmailModal';
import { PlatformAdminsSection } from '@/src/components/PlatformAdminsSection';
import { useTeamAccess } from '@/src/hooks/useTeamAccess';
import { WORKSPACE_ROLE_LABELS } from '@/src/utils/ledger';
import type {
  PlatformAdmin,
  PlatformAdminInput,
  Workspace,
  WorkspaceInvite,
  WorkspaceMember,
  WorkspaceRole,
} from '@/src/types/ledger';

interface TeamAccessPageProps {
  currentUid: string;
  currentUserEmail?: string;
  isMaster: boolean;
  isBaseMaster?: boolean;
  platformAdmins?: PlatformAdmin[];
  onCreatePlatformAdmin?: (input: PlatformAdminInput) => Promise<void>;
  onUpdatePlatformAdmin?: (adminId: string, input: PlatformAdminInput) => Promise<void>;
  onDeletePlatformAdmin?: (adminId: string) => Promise<void>;
  hasGmailAccess: boolean;
  activeWorkspace: Workspace | null;
  activeRole: WorkspaceRole;
  members: WorkspaceMember[];
  pendingInvites: WorkspaceInvite[];
  sentInvites: WorkspaceInvite[];
  onInviteMember: (email: string, role: Exclude<WorkspaceRole, 'admin'>) => Promise<WorkspaceInvite>;
  onAcceptInvite: (invite: WorkspaceInvite) => Promise<void>;
  onDeclineInvite: (inviteId: string) => Promise<void>;
  onCancelInvite: (inviteId: string) => Promise<void>;
  onUpdateMemberRole: (memberUid: string, role: WorkspaceRole) => Promise<void>;
  onRemoveMember: (memberUid: string) => Promise<void>;
  onAuthorizeGmailSend: () => Promise<string>;
  onClearGmailAccess: () => void;
  onNavigateToSettings?: () => void;
}

/**
 * Página de gestão de Equipe, Convites, Permissões (RBAC) e Administradores Master.
 */
export function TeamAccessPage({
  currentUid,
  currentUserEmail = '',
  isMaster,
  isBaseMaster = false,
  platformAdmins = [],
  onCreatePlatformAdmin,
  onUpdatePlatformAdmin,
  onDeletePlatformAdmin,
  hasGmailAccess,
  activeWorkspace,
  activeRole,
  members,
  pendingInvites,
  sentInvites,
  onInviteMember,
  onAcceptInvite,
  onDeclineInvite,
  onCancelInvite,
  onUpdateMemberRole,
  onRemoveMember,
  onAuthorizeGmailSend,
  onClearGmailAccess,
  onNavigateToSettings,
}: TeamAccessPageProps) {
  const isAdmin = activeRole === 'admin';
  const team = useTeamAccess({
    onInviteMember,
    onAuthorizeGmailSend,
    onClearGmailAccess,
    onCreatePlatformAdmin,
    onUpdatePlatformAdmin,
    onDeletePlatformAdmin,
  });

  return (
    <div className="flex flex-col gap-6">
      <div className="hidden md:block">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Equipe e Acesso Compartilhado</h1>
        <p className="text-sm text-slate-600 mt-1">
          Convide outros usuários por e-mail Google para visualizar e operar a mesma empresa em tempo real.
        </p>
      </div>

      {/* Convites recebidos */}
      {pendingInvites.length > 0 && (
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
                      team.setMemberActionError(null);
                      void onDeclineInvite(invite.id).catch((err) => {
                        team.setMemberActionError(
                          err instanceof Error ? err.message : 'Não foi possível recusar o convite.'
                        );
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
                      team.setMemberActionError(null);
                      void onAcceptInvite(invite).catch((err) => {
                        team.setMemberActionError(
                          err instanceof Error ? err.message : 'Não foi possível aceitar o convite.'
                        );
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
      )}

      {!activeWorkspace ? (
        <div className="bg-white border border-slate-200 rounded-xl p-6 text-center space-y-3">
          <div className="space-y-1">
            <p className="text-sm font-semibold text-slate-900">Nenhuma empresa ativa no momento</p>
            <p className="text-xs text-slate-500">
              {isMaster
                ? 'Crie ou selecione uma empresa na página de Configurações para gerenciar equipe e convites.'
                : 'Aguarde um convite ou selecione uma empresa em Configurações.'}
            </p>
          </div>
          {onNavigateToSettings && (
            <button
              type="button"
              onClick={onNavigateToSettings}
              className="min-h-[40px] inline-flex items-center justify-center px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap"
            >
              Ir para Configurações
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Convidar colaborador (Admin / Master) */}
          {isAdmin && (
            <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">Convidar usuário por e-mail Google</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Empresa ativa: <span className="font-medium text-slate-700">{activeWorkspace.name}</span>. Crie o convite e envie uma notificação via Gmail ou copie o link direto.
                </p>
              </div>

              {team.inviteError && (
                <div className="p-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg">
                  {team.inviteError}
                </div>
              )}
              {team.inviteSuccess && (
                <div className="p-3 text-sm text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg">
                  {team.inviteSuccess}
                </div>
              )}

              <form onSubmit={team.handleInviteSubmit} className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
                <div className="md:col-span-6">
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    E-mail Google do usuário *
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="email"
                      required
                      value={team.inviteEmail}
                      onChange={(e) => team.setInviteEmail(e.target.value)}
                      placeholder="colaborador@gmail.com"
                      className="w-full min-h-[44px] sm:min-h-0 pl-9 pr-3 py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                    />
                  </div>
                </div>

                <div className="md:col-span-3">
                  <label className="block text-xs font-medium text-slate-600 mb-1">Permissão</label>
                  <select
                    value={team.inviteRole}
                    onChange={(e) => team.setInviteRole(e.target.value as Exclude<WorkspaceRole, 'admin'>)}
                    className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                  >
                    <option value="operator">Operador (ver e registrar)</option>
                    <option value="viewer">Visualizador (somente leitura)</option>
                  </select>
                </div>

                <div className="md:col-span-3">
                  <button
                    type="submit"
                    disabled={team.inviting}
                    className="w-full min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap disabled:opacity-60"
                  >
                    <UserPlus className="w-4 h-4 shrink-0" />
                    {team.inviting ? 'Salvando...' : 'Convidar Usuário'}
                  </button>
                </div>
              </form>

              {sentInvites.length > 0 && (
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
                            onClick={() => {
                              team.setEmailSendError(null);
                              team.setEmailModalInvite(inv);
                            }}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-md whitespace-nowrap"
                          >
                            <Send className="w-3.5 h-3.5 shrink-0" />
                            Enviar por Gmail
                          </button>
                          <button
                            type="button"
                            onClick={() => void team.handleCopyInviteMessage(inv)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md whitespace-nowrap"
                          >
                            {team.copiedInviteId === inv.id ? (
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
                              team.setInviteError(null);
                              void onCancelInvite(inv.id).catch((err) => {
                                team.setInviteError(err instanceof Error ? err.message : 'Erro ao cancelar convite.');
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
              )}
            </div>
          )}

          {/* Membros com acesso */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h2 className="text-base font-semibold text-slate-900">Membros com acesso ({members.length})</h2>
            </div>

            {team.memberActionError && (
              <div className="mx-5 mt-4 p-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg">
                {team.memberActionError}
              </div>
            )}

            <div className="md:hidden divide-y divide-slate-100">
              {members.map((member) => {
                const isOwnerRow = member.uid === activeWorkspace.ownerId;
                const isSelf = member.uid === currentUid;
                return (
                  <div key={member.uid} className="p-4 space-y-3">
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900 truncate">
                        {member.displayName || 'Usuário'}
                        {isSelf && <span className="text-xs text-slate-400 font-normal ml-1.5">(você)</span>}
                      </p>
                      <p className="font-mono text-xs text-slate-500 truncate mt-0.5">{member.email}</p>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      {isAdmin && !isOwnerRow ? (
                        <select
                          value={member.role}
                          onChange={(e) => {
                            team.setMemberActionError(null);
                            void onUpdateMemberRole(member.uid, e.target.value as WorkspaceRole).catch((err) => {
                              team.setMemberActionError(
                                err instanceof Error ? err.message : 'Não foi possível alterar a permissão.'
                              );
                            });
                          }}
                          className="flex-1 min-h-[44px] px-3 py-2 text-base bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900"
                        >
                          <option value="admin">Administrador</option>
                          <option value="operator">Operador</option>
                          <option value="viewer">Visualizador</option>
                        </select>
                      ) : (
                        <span className="text-xs font-medium text-slate-700">
                          {WORKSPACE_ROLE_LABELS[member.role]}
                          {isOwnerRow ? ' · Proprietário' : ''}
                        </span>
                      )}

                      {isAdmin && !isOwnerRow && (
                        team.confirmRemoveUid === member.uid ? (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                team.setMemberActionError(null);
                                void onRemoveMember(member.uid).catch((err) => {
                                  team.setMemberActionError(
                                    err instanceof Error ? err.message : 'Não foi possível remover o membro.'
                                  );
                                });
                                team.setConfirmRemoveUid(null);
                              }}
                              className="min-h-[44px] px-3 text-xs font-medium text-white bg-red-700 rounded-lg whitespace-nowrap"
                            >
                              Confirmar
                            </button>
                            <button
                              type="button"
                              onClick={() => team.setConfirmRemoveUid(null)}
                              className="min-h-[44px] px-3 text-xs text-slate-700 bg-slate-100 rounded-lg whitespace-nowrap"
                            >
                              Cancelar
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => team.setConfirmRemoveUid(member.uid)}
                            aria-label={`Revogar acesso de ${member.email}`}
                            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-slate-600 bg-white border border-slate-200 rounded-lg"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                    <th className="py-2.5 px-5">Usuário</th>
                    <th className="py-2.5 px-4">E-mail</th>
                    <th className="py-2.5 px-4">Perfil</th>
                    {isAdmin && <th className="py-2.5 px-5 text-right">Ações</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {members.map((member) => {
                    const isOwnerRow = member.uid === activeWorkspace.ownerId;
                    const isSelf = member.uid === currentUid;
                    return (
                      <tr key={member.uid} className="hover:bg-slate-50">
                        <td className="py-2.5 px-5 font-medium text-slate-900">
                          {member.displayName || 'Usuário'}
                          {isSelf && <span className="text-xs text-slate-400 ml-2">(você)</span>}
                        </td>
                        <td className="py-2.5 px-4 font-mono text-xs text-slate-600">{member.email}</td>
                        <td className="py-2.5 px-4">
                          {isAdmin && !isOwnerRow ? (
                            <select
                              value={member.role}
                              onChange={(e) => {
                                team.setMemberActionError(null);
                                void onUpdateMemberRole(member.uid, e.target.value as WorkspaceRole).catch((err) => {
                                  team.setMemberActionError(
                                    err instanceof Error ? err.message : 'Não foi possível alterar a permissão.'
                                  );
                                });
                              }}
                              className="px-2.5 py-1 text-xs bg-white border border-slate-300 rounded-md text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900"
                            >
                              <option value="admin">Administrador</option>
                              <option value="operator">Operador</option>
                              <option value="viewer">Visualizador</option>
                            </select>
                          ) : (
                            <span className="text-xs font-medium text-slate-700">
                              {WORKSPACE_ROLE_LABELS[member.role]}
                              {isOwnerRow ? ' · Proprietário' : ''}
                            </span>
                          )}
                        </td>
                        {isAdmin && (
                          <td className="py-2.5 px-5 text-right">
                            {!isOwnerRow &&
                              (team.confirmRemoveUid === member.uid ? (
                                <div className="inline-flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      team.setMemberActionError(null);
                                      void onRemoveMember(member.uid).catch((err) => {
                                        team.setMemberActionError(
                                          err instanceof Error ? err.message : 'Não foi possível remover o membro.'
                                        );
                                      });
                                      team.setConfirmRemoveUid(null);
                                    }}
                                    className="text-xs font-medium text-red-700 hover:underline whitespace-nowrap"
                                  >
                                    Confirmar
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => team.setConfirmRemoveUid(null)}
                                    className="text-xs text-slate-500 hover:text-slate-800 whitespace-nowrap"
                                  >
                                    Cancelar
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => team.setConfirmRemoveUid(member.uid)}
                                  title="Revogar acesso"
                                  className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-md"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              ))}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {isMaster && (
        <PlatformAdminsSection
          currentUserEmail={currentUserEmail}
          isBaseMaster={isBaseMaster}
          platformAdmins={platformAdmins}
          newAdminEmail={team.newAdminEmail}
          setNewAdminEmail={team.setNewAdminEmail}
          newAdminLabel={team.newAdminLabel}
          setNewAdminLabel={team.setNewAdminLabel}
          savingAdmin={team.savingAdmin}
          editingAdminId={team.editingAdminId}
          setEditingAdminId={team.setEditingAdminId}
          editAdminEmail={team.editAdminEmail}
          setEditAdminEmail={team.setEditAdminEmail}
          editAdminLabel={team.editAdminLabel}
          setEditAdminLabel={team.setEditAdminLabel}
          confirmDeleteAdminId={team.confirmDeleteAdminId}
          setConfirmDeleteAdminId={team.setConfirmDeleteAdminId}
          adminFeedback={team.adminFeedback}
          setAdminFeedback={team.setAdminFeedback}
          canCreateAdmin={Boolean(onCreatePlatformAdmin)}
          canUpdateAdmin={Boolean(onUpdatePlatformAdmin)}
          canDeleteAdmin={Boolean(onDeletePlatformAdmin)}
          onCreateSubmit={team.handleCreateAdminSubmit}
          onSaveEdit={team.handleSaveAdminEdit}
          onDelete={team.handleDeleteAdmin}
        />
      )}

      <InviteEmailModal
        invite={team.emailModalInvite}
        draft={team.emailDraftPreview}
        emailSendError={team.emailSendError}
        sendingEmail={team.sendingEmail}
        copiedInviteId={team.copiedInviteId}
        hasGmailAccess={hasGmailAccess}
        onClose={() => team.setEmailModalInvite(null)}
        onCopy={team.handleCopyInviteMessage}
        onConfirmSendGmail={team.handleConfirmSendGmail}
      />
    </div>
  );
}
