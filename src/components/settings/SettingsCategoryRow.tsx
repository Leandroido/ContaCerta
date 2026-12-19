import React from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import { BLUEPRINT_LIMITS } from '@/src/utils/ledger';
import type { ProductCategory } from '@/src/types/ledger';

interface SettingsCategoryRowProps {
  category: ProductCategory;
  usageCount: number;
  canEditCatalogs: boolean;
  savingCategory: boolean;
  isEditing: boolean;
  isDeleting: boolean;
  editCategoryName: string;
  onEditNameChange: (value: string) => void;
  onStartEdit: () => void;
  onCancelEdit: () => void;
  onSaveEdit: (id: string) => Promise<void>;
  onRequestDelete: () => void;
  onCancelDelete: () => void;
  onConfirmDelete: (id: string) => Promise<void>;
}

/**
 * Linha individual da listagem de categorias com edição inline e confirmação de exclusão.
 */
export function SettingsCategoryRow({
  category,
  usageCount,
  canEditCatalogs,
  savingCategory,
  isEditing,
  isDeleting,
  editCategoryName,
  onEditNameChange,
  onStartEdit,
  onCancelEdit,
  onSaveEdit,
  onRequestDelete,
  onCancelDelete,
  onConfirmDelete,
}: SettingsCategoryRowProps) {
  return (
    <div className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-sm">
      {isEditing ? (
        <div className="flex-1 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <input
            type="text"
            required
            maxLength={BLUEPRINT_LIMITS.PRODUCT_CATEGORY_MAX}
            value={editCategoryName}
            onChange={(e) => onEditNameChange(e.target.value)}
            className="flex-1 px-2.5 py-1.5 text-sm bg-white border border-slate-300 rounded-lg"
          />
          <div className="flex items-center gap-1.5 justify-end">
            <button
              type="button"
              disabled={savingCategory}
              onClick={() => void onSaveEdit(category.id)}
              className="min-h-[36px] px-3 text-xs font-medium text-white bg-slate-900 rounded-lg whitespace-nowrap"
            >
              Salvar
            </button>
            <button
              type="button"
              onClick={onCancelEdit}
              className="min-h-[36px] px-3 text-xs text-slate-700 bg-slate-100 rounded-lg whitespace-nowrap"
            >
              Cancelar
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="min-w-0">
            <p className="font-medium text-slate-900 truncate">{category.name}</p>
            <p className="text-xs text-slate-500">
              {usageCount} {usageCount === 1 ? 'produto vinculado' : 'produtos vinculados'}
            </p>
          </div>
          {canEditCatalogs && (
            <div className="flex items-center gap-1.5 shrink-0">
              {isDeleting ? (
                <>
                  <button
                    type="button"
                    disabled={savingCategory}
                    onClick={() => void onConfirmDelete(category.id)}
                    className="min-h-[36px] px-3 text-xs font-medium text-white bg-red-700 rounded-lg whitespace-nowrap"
                  >
                    Confirmar
                  </button>
                  <button
                    type="button"
                    onClick={onCancelDelete}
                    className="min-h-[36px] px-3 text-xs text-slate-700 bg-slate-100 rounded-lg whitespace-nowrap"
                  >
                    Cancelar
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={onStartEdit}
                    aria-label={`Editar categoria ${category.name}`}
                    className="min-h-[36px] px-2.5 inline-flex items-center gap-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg whitespace-nowrap"
                  >
                    <Pencil className="w-3.5 h-3.5 shrink-0" />
                    Editar
                  </button>
                  <button
                    type="button"
                    onClick={onRequestDelete}
                    aria-label={`Excluir categoria ${category.name}`}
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
}
