import React from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { BLUEPRINT_LIMITS } from '@/src/utils/ledger';
import type { Payment, WorkspacePaymentMethod } from '@/src/types/ledger';

export interface SettingsPaymentMethodsTabProps {
  canEditCatalogs: boolean;
  canCreatePaymentMethod: boolean;
  paymentMethods: WorkspacePaymentMethod[];
  payments: Payment[];
  newPmLabel: string;
  setNewPmLabel: (v: string) => void;
  newPmCode: string;
  setNewPmCode: (v: string) => void;
  newPmActive: boolean;
  setNewPmActive: (v: boolean) => void;
  savingPm: boolean;
  editingPmId: string | null;
  setEditingPmId: (id: string | null) => void;
  editPmLabel: string;
  setEditPmLabel: (v: string) => void;
  editPmCode: string;
  setEditPmCode: (v: string) => void;
  editPmActive: boolean;
  setEditPmActive: (v: boolean) => void;
  confirmDeletePmId: string | null;
  setConfirmDeletePmId: (id: string | null) => void;
  onCreatePmSubmit: (e: React.FormEvent) => Promise<void>;
  onSavePmEdit: (id: string) => Promise<void>;
  onDeletePmConfirm: (id: string) => Promise<void>;
  setCatalogFeedback: (feedback: { type: 'success' | 'error'; text: string } | null) => void;
}

/**
 * Aba de gerenciamento de formas de pagamento personalizadas no banco da empresa.
 */
export function SettingsPaymentMethodsTab({
  canEditCatalogs,
  canCreatePaymentMethod,
  paymentMethods,
  payments,
  newPmLabel,
  setNewPmLabel,
  newPmCode,
  setNewPmCode,
  newPmActive,
  setNewPmActive,
  savingPm,
  editingPmId,
  setEditingPmId,
  editPmLabel,
  setEditPmLabel,
  editPmCode,
  setEditPmCode,
  editPmActive,
  setEditPmActive,
  confirmDeletePmId,
  setConfirmDeletePmId,
  onCreatePmSubmit,
  onSavePmEdit,
  onDeletePmConfirm,
  setCatalogFeedback,
}: SettingsPaymentMethodsTabProps) {
  return (
    <div className="space-y-3">
      {canEditCatalogs && canCreatePaymentMethod && (
        <form onSubmit={onCreatePmSubmit} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
          <input
            type="text"
            required
            maxLength={BLUEPRINT_LIMITS.PAYMENT_METHOD_LABEL_MAX}
            value={newPmLabel}
            onChange={(e) => setNewPmLabel(e.target.value)}
            placeholder="Nome exibido (ex.: Cartão de Débito)"
            className="sm:col-span-5 min-h-[42px] sm:min-h-0 px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
          <input
            type="text"
            maxLength={BLUEPRINT_LIMITS.PAYMENT_METHOD_CODE_MAX}
            value={newPmCode}
            onChange={(e) => setNewPmCode(e.target.value)}
            placeholder="Código (auto se vazio)"
            className="sm:col-span-3 min-h-[42px] sm:min-h-0 px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
          <label className="sm:col-span-2 flex items-center gap-2 text-xs text-slate-700 cursor-pointer px-1">
            <input
              type="checkbox"
              checked={newPmActive}
              onChange={(e) => setNewPmActive(e.target.checked)}
              className="w-4 h-4 rounded border-slate-300 text-slate-900"
            />
            Ativa
          </label>
          <button
            type="submit"
            disabled={savingPm}
            className="sm:col-span-2 min-h-[42px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg disabled:opacity-60 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5 shrink-0" />
            Adicionar
          </button>
        </form>
      )}

      {paymentMethods.length === 0 ? (
        <div className="border border-dashed border-slate-200 rounded-lg p-4 text-xs text-slate-500 text-center">
          Nenhuma forma de pagamento salva no banco ainda. Clique em &quot;Importar padrões para o banco&quot; ou cadastre acima.
        </div>
      ) : (
        <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
          {paymentMethods.map((pm) => {
            const usedPaymentsCount = payments.filter(
              (pay) => pay.method.trim().toLowerCase() === pm.code.trim().toLowerCase()
            ).length;
            const isEditingThis = editingPmId === pm.id;
            const isDeletingThis = confirmDeletePmId === pm.id;
            return (
              <div
                key={pm.id}
                className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-sm"
              >
                {isEditingThis ? (
                  <div className="flex-1 grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                    <input
                      type="text"
                      required
                      maxLength={BLUEPRINT_LIMITS.PAYMENT_METHOD_LABEL_MAX}
                      value={editPmLabel}
                      onChange={(e) => setEditPmLabel(e.target.value)}
                      className="sm:col-span-4 px-2.5 py-1.5 text-sm bg-white border border-slate-300 rounded-lg"
                    />
                    <input
                      type="text"
                      disabled={usedPaymentsCount > 0}
                      maxLength={BLUEPRINT_LIMITS.PAYMENT_METHOD_CODE_MAX}
                      value={editPmCode}
                      onChange={(e) => setEditPmCode(e.target.value)}
                      title={
                        usedPaymentsCount > 0
                          ? 'Código bloqueado porque há pagamentos históricos vinculados'
                          : 'Código identificador'
                      }
                      className="sm:col-span-3 px-2.5 py-1.5 text-sm font-mono bg-white border border-slate-300 rounded-lg disabled:bg-slate-50 disabled:text-slate-500"
                    />
                    <label className="sm:col-span-2 flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={editPmActive}
                        onChange={(e) => setEditPmActive(e.target.checked)}
                        className="w-4 h-4 rounded border-slate-300 text-slate-900"
                      />
                      Ativa
                    </label>
                    <div className="sm:col-span-3 flex items-center gap-1.5 justify-end">
                      <button
                        type="button"
                        disabled={savingPm}
                        onClick={() => void onSavePmEdit(pm.id)}
                        className="min-h-[36px] px-3 text-xs font-medium text-white bg-slate-900 rounded-lg whitespace-nowrap"
                      >
                        Salvar
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingPmId(null)}
                        className="min-h-[36px] px-3 text-xs text-slate-700 bg-slate-100 rounded-lg whitespace-nowrap"
                      >
                        Cancelar
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="min-w-0">
                      <p className="font-medium text-slate-900">
                        {pm.label}{' '}
                        <span className="font-mono text-xs text-slate-500">({pm.code})</span>{' '}
                        <span
                          className={`text-xs font-medium ${
                            pm.active ? 'text-emerald-700' : 'text-slate-400'
                          }`}
                        >
                          · {pm.active ? 'Ativa' : 'Inativa'}
                        </span>
                      </p>
                      <p className="text-xs text-slate-500">
                        {usedPaymentsCount}{' '}
                        {usedPaymentsCount === 1 ? 'pagamento registrado' : 'pagamentos registrados'}
                      </p>
                    </div>
                    {canEditCatalogs && (
                      <div className="flex items-center gap-1.5 shrink-0">
                        {isDeletingThis ? (
                          <>
                            <button
                              type="button"
                              disabled={savingPm}
                              onClick={() => void onDeletePmConfirm(pm.id)}
                              className="min-h-[36px] px-3 text-xs font-medium text-white bg-red-700 rounded-lg whitespace-nowrap"
                            >
                              Confirmar
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeletePmId(null)}
                              className="min-h-[36px] px-3 text-xs text-slate-700 bg-slate-100 rounded-lg whitespace-nowrap"
                            >
                              Cancelar
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setCatalogFeedback(null);
                                setEditingPmId(pm.id);
                                setEditPmLabel(pm.label);
                                setEditPmCode(pm.code);
                                setEditPmActive(pm.active);
                              }}
                              aria-label={`Editar forma de pagamento ${pm.label}`}
                              className="min-h-[36px] px-2.5 inline-flex items-center gap-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg whitespace-nowrap"
                            >
                              <Pencil className="w-3.5 h-3.5 shrink-0" />
                              Editar
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeletePmId(pm.id)}
                              aria-label={`Excluir forma de pagamento ${pm.label}`}
                              className="min-h-[36px] px-2.5 inline-flex items-center gap-1 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-lg whitespace-nowrap"
                            >
                              <Trash2 className="w-3.5 h-3.5 shrink-0" />
                              Excluir
                            </button>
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
