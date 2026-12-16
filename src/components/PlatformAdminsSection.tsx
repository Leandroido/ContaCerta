import React from 'react';
import { Pencil, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import { BLUEPRINT_LIMITS } from '@/src/utils/ledger';
import type { PlatformAdmin } from '@/src/types/ledger';

interface PlatformAdminsSectionProps {
  currentUserEmail: string;
  isBaseMaster: boolean;
  platformAdmins: PlatformAdmin[];
  newAdminEmail: string;
  setNewAdminEmail: (email: string) => void;
  newAdminLabel: string;
  setNewAdminLabel: (label: string) => void;
  savingAdmin: boolean;
  editingAdminId: string | null;
  setEditingAdminId: (id: string | null) => void;
  editAdminEmail: string;
  setEditAdminEmail: (email: string) => void;
  editAdminLabel: string;
  setEditAdminLabel: (label: string) => void;
  confirmDeleteAdminId: string | null;
  setConfirmDeleteAdminId: (id: string | null) => void;
  adminFeedback: { type: 'success' | 'error'; text: string } | null;
  setAdminFeedback: (feedback: { type: 'success' | 'error'; text: string } | null) => void;
  canCreateAdmin: boolean;
  canUpdateAdmin: boolean;
  canDeleteAdmin: boolean;
  onCreateSubmit: (e: React.FormEvent) => Promise<void>;
  onSaveEdit: (adminId: string) => Promise<void>;
  onDelete: (adminId: string) => Promise<void>;
}

/**
 * Seção de gestão dos administradores Master globais salvos em /platformAdmins.
 */
export function PlatformAdminsSection({
  currentUserEmail,
  isBaseMaster,
  platformAdmins,
  newAdminEmail,
  setNewAdminEmail,
  newAdminLabel,
  setNewAdminLabel,
  savingAdmin,
  editingAdminId,
  setEditingAdminId,
  editAdminEmail,
  setEditAdminEmail,
  editAdminLabel,
  setEditAdminLabel,
  confirmDeleteAdminId,
  setConfirmDeleteAdminId,
  adminFeedback,
  setAdminFeedback,
  canCreateAdmin,
  canUpdateAdmin,
  canDeleteAdmin,
  onCreateSubmit,
  onSaveEdit,
  onDelete,
}: PlatformAdminsSectionProps) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-4">
      <div className="flex items-start gap-3">
        <ShieldCheck className="w-5 h-5 text-slate-900 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <h2 className="text-base font-semibold text-slate-900">
            Administradores Master no Banco ({platformAdmins.length})
          </h2>
          <p className="text-xs text-slate-500">
            Conectado como <span className="font-mono">{currentUserEmail || 'usuário autenticado'}</span>. Gerencie contas com acesso administrativo global armazenadas no banco de dados.
          </p>
        </div>
      </div>

      {adminFeedback && (
        <div
          className={`p-2.5 text-xs rounded-lg border ${
            adminFeedback.type === 'error'
              ? 'text-red-800 bg-red-50 border-red-200'
              : 'text-emerald-800 bg-emerald-50 border-emerald-200'
          }`}
        >
          {adminFeedback.text}
        </div>
      )}

      {isBaseMaster && canCreateAdmin && (
        <form onSubmit={onCreateSubmit} className="grid grid-cols-1 sm:grid-cols-12 gap-2">
          <input
            type="email"
            required
            maxLength={BLUEPRINT_LIMITS.EMAIL_MAX}
            value={newAdminEmail}
            onChange={(e) => setNewAdminEmail(e.target.value)}
            placeholder="E-mail Google do administrador Master"
            className="sm:col-span-5 min-h-[42px] sm:min-h-0 px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
          <input
            type="text"
            maxLength={BLUEPRINT_LIMITS.PLATFORM_ADMIN_LABEL_MAX}
            value={newAdminLabel}
            onChange={(e) => setNewAdminLabel(e.target.value)}
            placeholder="Nome ou observação (opcional)"
            className="sm:col-span-5 min-h-[42px] sm:min-h-0 px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
          <button
            type="submit"
            disabled={savingAdmin}
            className="sm:col-span-2 min-h-[42px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg disabled:opacity-60 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5 shrink-0" />
            Adicionar
          </button>
        </form>
      )}

      {platformAdmins.length === 0 ? (
        <p className="text-xs text-slate-500 border border-dashed border-slate-200 rounded-lg p-3">
          Nenhum administrador Master adicional cadastrado no banco até o momento.
        </p>
      ) : (
        <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
          {platformAdmins.map((admin) => {
            const isEditingThis = editingAdminId === admin.id;
            const isDeletingThis = confirmDeleteAdminId === admin.id;
            return (
              <div
                key={admin.id}
                className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-sm"
              >
                {isEditingThis ? (
                  <div className="flex-1 grid grid-cols-1 sm:grid-cols-12 gap-2">
                    <input
                      type="email"
                      required
                      maxLength={BLUEPRINT_LIMITS.EMAIL_MAX}
                      value={editAdminEmail}
                      onChange={(e) => setEditAdminEmail(e.target.value)}
                      className="sm:col-span-5 px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                    />
                    <input
                      type="text"
                      maxLength={BLUEPRINT_LIMITS.PLATFORM_ADMIN_LABEL_MAX}
                      value={editAdminLabel}
                      onChange={(e) => setEditAdminLabel(e.target.value)}
                      placeholder="Descrição"
                      className="sm:col-span-4 px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                    />
                    <div className="sm:col-span-3 flex items-center gap-1.5 justify-end">
                      <button
                        type="button"
                        disabled={savingAdmin}
                        onClick={() => void onSaveEdit(admin.id)}
                        className="min-h-[34px] px-2.5 text-xs font-medium text-white bg-slate-900 rounded-lg whitespace-nowrap"
                      >
                        Salvar
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingAdminId(null)}
                        className="min-h-[34px] px-2.5 text-xs text-slate-700 bg-slate-100 rounded-lg whitespace-nowrap"
                      >
                        Cancelar
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="min-w-0">
                      <p className="font-mono text-xs font-medium text-slate-900 truncate">{admin.email}</p>
                      {admin.label && <p className="text-xs text-slate-500 truncate">{admin.label}</p>}
                    </div>
                    {isBaseMaster && (
                      <div className="flex items-center gap-1.5 shrink-0">
                        {isDeletingThis ? (
                          <>
                            <button
                              type="button"
                              disabled={savingAdmin}
                              onClick={() => void onDelete(admin.id)}
                              className="min-h-[34px] px-2.5 text-xs font-medium text-white bg-red-700 rounded-lg whitespace-nowrap"
                            >
                              Confirmar
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteAdminId(null)}
                              className="min-h-[34px] px-2.5 text-xs text-slate-700 bg-slate-100 rounded-lg whitespace-nowrap"
                            >
                              Cancelar
                            </button>
                          </>
                        ) : (
                          <>
                            {canUpdateAdmin && (
                              <button
                                type="button"
                                onClick={() => {
                                  setAdminFeedback(null);
                                  setEditingAdminId(admin.id);
                                  setEditAdminEmail(admin.email);
                                  setEditAdminLabel(admin.label);
                                }}
                                aria-label={`Editar administrador ${admin.email}`}
                                className="min-h-[34px] px-2.5 inline-flex items-center gap-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg whitespace-nowrap"
                              >
                                <Pencil className="w-3.5 h-3.5 shrink-0" />
                                Editar
                              </button>
                            )}
                            {canDeleteAdmin && (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteAdminId(admin.id)}
                                aria-label={`Excluir administrador ${admin.email}`}
                                className="min-h-[34px] px-2.5 inline-flex items-center gap-1 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-lg whitespace-nowrap"
                              >
                                <Trash2 className="w-3.5 h-3.5 shrink-0" />
                                Excluir
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    )}
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
