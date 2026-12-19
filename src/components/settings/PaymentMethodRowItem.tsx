import React from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import type { WorkspacePaymentMethod } from '@/src/types/ledger';
import { BLUEPRINT_LIMITS } from '@/src/utils/ledger';

interface PaymentMethodRowItemProps {
  pm: WorkspacePaymentMethod;
  usedPaymentsCount: number;
  canEditCatalogs: boolean;
  isEditing: boolean;
  isDeleting: boolean;
  saving: boolean;
  editLabel: string;
  onEditLabelChange: (v: string) => void;
  editCode: string;
  onEditCodeChange: (v: string) => void;
  editActive: boolean;
  onEditActiveChange: (v: boolean) => void;
  onStartEdit: () => void;
  onCancelEdit: () => void;
  onSaveEdit: () => Promise<void>;
  onRequestDelete: () => void;
  onCancelDelete: () => void;
  onConfirmDelete: () => Promise<void>;
}

/**
 * Linha individual de forma de pagamento com edição inline, status e confirmação de exclusão.
 */
export function PaymentMethodRowItem(props: PaymentMethodRowItemProps) {
  const { pm, usedPaymentsCount, canEditCatalogs, isEditing, isDeleting, saving } = props;

  if (isEditing) {
    return (
      <div className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-sm">
        <div className="flex-1 grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
          <input
            type="text"
            required
            maxLength={BLUEPRINT_LIMITS.PAYMENT_METHOD_LABEL_MAX}
            value={props.editLabel}
            onChange={(e) => props.onEditLabelChange(e.target.value)}
            className="sm:col-span-4 px-2.5 py-1.5 text-sm bg-white border border-slate-300 rounded-lg"
          />
          <input
            type="text"
            disabled={usedPaymentsCount > 0}
            maxLength={BLUEPRINT_LIMITS.PAYMENT_METHOD_CODE_MAX}
            value={props.editCode}
            onChange={(e) => props.onEditCodeChange(e.target.value)}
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
              checked={props.editActive}
              onChange={(e) => props.onEditActiveChange(e.target.checked)}
              className="w-4 h-4 rounded border-slate-300 text-slate-900"
            />
            Ativa
          </label>
          <div className="sm:col-span-3 flex items-center gap-1.5 justify-end">
            <button
              type="button"
              disabled={saving}
              onClick={() => void props.onSaveEdit()}
              className="min-h-[36px] px-3 text-xs font-medium text-white bg-slate-900 rounded-lg whitespace-nowrap"
            >
              Salvar
            </button>
            <button
              type="button"
              onClick={props.onCancelEdit}
              className="min-h-[36px] px-3 text-xs text-slate-700 bg-slate-100 rounded-lg whitespace-nowrap"
            >
              Cancelar
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-sm">
      <div className="min-w-0">
        <p className="font-medium text-slate-900">
          {pm.label} <span className="font-mono text-xs text-slate-500">({pm.code})</span>{' '}
          <span className={`text-xs font-medium ${pm.active ? 'text-emerald-700' : 'text-slate-400'}`}>
            · {pm.active ? 'Ativa' : 'Inativa'}
          </span>
        </p>
        <p className="text-xs text-slate-500">
          {usedPaymentsCount} {usedPaymentsCount === 1 ? 'pagamento registrado' : 'pagamentos registrados'}
        </p>
      </div>
      {canEditCatalogs && (
        <div className="flex items-center gap-1.5 shrink-0">
          {isDeleting ? (
            <>
              <button
                type="button"
                disabled={saving}
                onClick={() => void props.onConfirmDelete()}
                className="min-h-[36px] px-3 text-xs font-medium text-white bg-red-700 rounded-lg whitespace-nowrap"
              >
                Confirmar
              </button>
              <button
                type="button"
                onClick={props.onCancelDelete}
                className="min-h-[36px] px-3 text-xs text-slate-700 bg-slate-100 rounded-lg whitespace-nowrap"
              >
                Cancelar
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={props.onStartEdit}
                aria-label={`Editar forma de pagamento ${pm.label}`}
                className="min-h-[36px] px-2.5 inline-flex items-center gap-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg whitespace-nowrap"
              >
                <Pencil className="w-3.5 h-3.5 shrink-0" />
                Editar
              </button>
              <button
                type="button"
                onClick={props.onRequestDelete}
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
    </div>
  );
}
