import React from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import type { PlatformAdmin } from '@/src/types/ledger';
import { BLUEPRINT_LIMITS } from '@/src/utils/ledger';

interface PlatformAdminRowItemProps {
  admin: PlatformAdmin;
  isBaseMaster: boolean;
  canUpdate: boolean;
  canDelete: boolean;
  isEditing: boolean;
  isDeleting: boolean;
  saving: boolean;
  editEmail: string;
  onEditEmailChange: (email: string) => void;
  editLabel: string;
  onEditLabelChange: (label: string) => void;
  onStartEdit: () => void;
  onCancelEdit: () => void;
  onSaveEdit: () => Promise<void>;
  onRequestDelete: () => void;
  onCancelDelete: () => void;
  onConfirmDelete: () => Promise<void>;
}

/**
 * Linha de exibição, edição inline e confirmação de remoção de um administrador Master.
 */
export function PlatformAdminRowItem(props: PlatformAdminRowItemProps) {
  const { admin, isBaseMaster, canUpdate, canDelete, isEditing, isDeleting, saving } = props;

  if (isEditing) {
    return (
      <div className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-sm">
        <div className="flex-1 grid grid-cols-1 sm:grid-cols-12 gap-2">
          <input
            type="email"
            required
            maxLength={BLUEPRINT_LIMITS.EMAIL_MAX}
            value={props.editEmail}
            onChange={(e) => props.onEditEmailChange(e.target.value)}
            className="sm:col-span-5 px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
          />
          <input
            type="text"
            maxLength={BLUEPRINT_LIMITS.PLATFORM_ADMIN_LABEL_MAX}
            value={props.editLabel}
            onChange={(e) => props.onEditLabelChange(e.target.value)}
            placeholder="Descrição"
            className="sm:col-span-4 px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
          />
          <div className="sm:col-span-3 flex items-center gap-1.5 justify-end">
            <button
              type="button"
              disabled={saving}
              onClick={() => void props.onSaveEdit()}
              className="min-h-[34px] px-2.5 text-xs font-medium text-white bg-slate-900 rounded-lg whitespace-nowrap"
            >
              Salvar
            </button>
            <button
              type="button"
              onClick={props.onCancelEdit}
              className="min-h-[34px] px-2.5 text-xs text-slate-700 bg-slate-100 rounded-lg whitespace-nowrap"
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
        <p className="font-mono text-xs font-medium text-slate-900 truncate">{admin.email}</p>
        {admin.label && <p className="text-xs text-slate-500 truncate">{admin.label}</p>}
      </div>
      {isBaseMaster && (
        <div className="flex items-center gap-1.5 shrink-0">
          {isDeleting ? (
            <>
              <button
                type="button"
                disabled={saving}
                onClick={() => void props.onConfirmDelete()}
                className="min-h-[34px] px-2.5 text-xs font-medium text-white bg-red-700 rounded-lg whitespace-nowrap"
              >
                Confirmar
              </button>
              <button
                type="button"
                onClick={props.onCancelDelete}
                className="min-h-[34px] px-2.5 text-xs text-slate-700 bg-slate-100 rounded-lg whitespace-nowrap"
              >
                Cancelar
              </button>
            </>
          ) : (
            <>
              {canUpdate && (
                <button
                  type="button"
                  onClick={props.onStartEdit}
                  aria-label={`Editar administrador ${admin.email}`}
                  className="min-h-[34px] px-2.5 inline-flex items-center gap-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg whitespace-nowrap"
                >
                  <Pencil className="w-3.5 h-3.5 shrink-0" />
                  Editar
                </button>
              )}
              {canDelete && (
                <button
                  type="button"
                  onClick={props.onRequestDelete}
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
    </div>
  );
}
