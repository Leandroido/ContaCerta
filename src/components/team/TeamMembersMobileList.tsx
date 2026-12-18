import { Trash2 } from 'lucide-react';
import type { WorkspaceMember, WorkspaceRole } from '@/src/types/ledger';
import { WORKSPACE_ROLE_LABELS } from '@/src/utils/ledger';

export interface TeamMembersListProps {
  members: WorkspaceMember[];
  ownerId: string;
  currentUid: string;
  isAdmin: boolean;
  confirmRemoveUid: string | null;
  setConfirmRemoveUid: (uid: string | null) => void;
  onUpdateMemberRole: (memberUid: string, role: WorkspaceRole) => Promise<void>;
  onRemoveMember: (memberUid: string) => Promise<void>;
  onError: (message: string | null) => void;
}

/** Lista de membros em cartões para visualização mobile com alteração de papel e revogação. */
export function TeamMembersMobileList(props: TeamMembersListProps) {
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
    <div className="md:hidden divide-y divide-slate-100">
      {members.map((member) => {
        const isOwnerRow = member.uid === ownerId;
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
                    onError(null);
                    void onUpdateMemberRole(member.uid, e.target.value as WorkspaceRole).catch((err) => {
                      onError(err instanceof Error ? err.message : 'Não foi possível alterar a permissão.');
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

              {isAdmin && !isOwnerRow &&
                (confirmRemoveUid === member.uid ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onError(null);
                        void onRemoveMember(member.uid).catch((err) => {
                          onError(err instanceof Error ? err.message : 'Não foi possível remover o membro.');
                        });
                        setConfirmRemoveUid(null);
                      }}
                      className="min-h-[44px] px-3 text-xs font-medium text-white bg-red-700 rounded-lg whitespace-nowrap"
                    >
                      Confirmar
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmRemoveUid(null)}
                      className="min-h-[44px] px-3 text-xs text-slate-700 bg-slate-100 rounded-lg whitespace-nowrap"
                    >
                      Cancelar
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmRemoveUid(member.uid)}
                    aria-label={`Revogar acesso de ${member.email}`}
                    className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-slate-600 bg-white border border-slate-200 rounded-lg"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
