import { Trash2 } from 'lucide-react';
import type { TeamMembersListProps } from '@/src/components/team/TeamMembersMobileList';
import type { WorkspaceRole } from '@/src/types/ledger';
import { WORKSPACE_ROLE_LABELS } from '@/src/utils/ledger';

/** Tabela desktop de membros com controle de permissão e confirmação de revogação. */
export function TeamMembersDesktopTable(props: TeamMembersListProps) {
  const {
    members,
    ownerId,
    currentUid,
    isAdmin,
    confirmRemoveUid,
    setConfirmRemoveUid,
    onUpdateMemberRole,
    onRemoveMember,
    onError,
  } = props;

  return (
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
            const isOwnerRow = member.uid === ownerId;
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
                        onError(null);
                        void onUpdateMemberRole(member.uid, e.target.value as WorkspaceRole).catch((err) => {
                          onError(err instanceof Error ? err.message : 'Não foi possível alterar a permissão.');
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
                      (confirmRemoveUid === member.uid ? (
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              onError(null);
                              void onRemoveMember(member.uid).catch((err) => {
                                onError(err instanceof Error ? err.message : 'Não foi possível remover o membro.');
                              });
                              setConfirmRemoveUid(null);
                            }}
                            className="text-xs font-medium text-red-700 hover:underline whitespace-nowrap"
                          >
                            Confirmar
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmRemoveUid(null)}
                            className="text-xs text-slate-500 hover:text-slate-800 whitespace-nowrap"
                          >
                            Cancelar
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmRemoveUid(member.uid)}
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
  );
}
