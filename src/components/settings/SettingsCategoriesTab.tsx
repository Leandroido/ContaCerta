import React from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { BLUEPRINT_LIMITS } from '@/src/utils/ledger';
import type { Product, ProductCategory } from '@/src/types/ledger';

export interface SettingsCategoriesTabProps {
  canEditCatalogs: boolean;
  canCreateCategory: boolean;
  categories: ProductCategory[];
  products: Product[];
  newCategoryName: string;
  setNewCategoryName: (v: string) => void;
  savingCategory: boolean;
  editingCategoryId: string | null;
  setEditingCategoryId: (id: string | null) => void;
  editCategoryName: string;
  setEditCategoryName: (v: string) => void;
  confirmDeleteCategoryId: string | null;
  setConfirmDeleteCategoryId: (id: string | null) => void;
  onCreateCategorySubmit: (e: React.FormEvent) => Promise<void>;
  onSaveCategoryEdit: (id: string) => Promise<void>;
  onDeleteCategoryConfirm: (id: string) => Promise<void>;
  setCatalogFeedback: (feedback: { type: 'success' | 'error'; text: string } | null) => void;
}

/**
 * Aba de gerenciamento de categorias de produtos nas configurações de catálogos.
 */
export function SettingsCategoriesTab({
  canEditCatalogs,
  canCreateCategory,
  categories,
  products,
  newCategoryName,
  setNewCategoryName,
  savingCategory,
  editingCategoryId,
  setEditingCategoryId,
  editCategoryName,
  setEditCategoryName,
  confirmDeleteCategoryId,
  setConfirmDeleteCategoryId,
  onCreateCategorySubmit,
  onSaveCategoryEdit,
  onDeleteCategoryConfirm,
  setCatalogFeedback,
}: SettingsCategoriesTabProps) {
  return (
    <div className="space-y-3">
      {canEditCatalogs && canCreateCategory && (
        <form onSubmit={onCreateCategorySubmit} className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            required
            maxLength={BLUEPRINT_LIMITS.PRODUCT_CATEGORY_MAX}
            value={newCategoryName}
            onChange={(e) => setNewCategoryName(e.target.value)}
            placeholder="Nova categoria (ex.: Confeitaria, Bebidas)"
            className="flex-1 min-h-[42px] sm:min-h-0 px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
          <button
            type="submit"
            disabled={savingCategory}
            className="min-h-[42px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg disabled:opacity-60 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5 shrink-0" />
            Adicionar Categoria
          </button>
        </form>
      )}

      {categories.length === 0 ? (
        <div className="border border-dashed border-slate-200 rounded-lg p-4 text-xs text-slate-500 text-center">
          Nenhuma categoria salva no banco ainda. Use &quot;Importar padrões para o banco&quot; ou adicione uma acima.
        </div>
      ) : (
        <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
          {categories.map((cat) => {
            const usageCount = products.filter(
              (p) => p.category.trim().toLowerCase() === cat.name.trim().toLowerCase()
            ).length;
            const isEditingThis = editingCategoryId === cat.id;
            const isDeletingThis = confirmDeleteCategoryId === cat.id;
            return (
              <div
                key={cat.id}
                className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-sm"
              >
                {isEditingThis ? (
                  <div className="flex-1 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                    <input
                      type="text"
                      required
                      maxLength={BLUEPRINT_LIMITS.PRODUCT_CATEGORY_MAX}
                      value={editCategoryName}
                      onChange={(e) => setEditCategoryName(e.target.value)}
                      className="flex-1 px-2.5 py-1.5 text-sm bg-white border border-slate-300 rounded-lg"
                    />
                    <div className="flex items-center gap-1.5 justify-end">
                      <button
                        type="button"
                        disabled={savingCategory}
                        onClick={() => void onSaveCategoryEdit(cat.id)}
                        className="min-h-[36px] px-3 text-xs font-medium text-white bg-slate-900 rounded-lg whitespace-nowrap"
                      >
                        Salvar
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingCategoryId(null)}
                        className="min-h-[36px] px-3 text-xs text-slate-700 bg-slate-100 rounded-lg whitespace-nowrap"
                      >
                        Cancelar
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="min-w-0">
                      <p className="font-medium text-slate-900 truncate">{cat.name}</p>
                      <p className="text-xs text-slate-500">
                        {usageCount} {usageCount === 1 ? 'produto vinculado' : 'produtos vinculados'}
                      </p>
                    </div>
                    {canEditCatalogs && (
                      <div className="flex items-center gap-1.5 shrink-0">
                        {isDeletingThis ? (
                          <>
                            <button
                              type="button"
                              disabled={savingCategory}
                              onClick={() => void onDeleteCategoryConfirm(cat.id)}
                              className="min-h-[36px] px-3 text-xs font-medium text-white bg-red-700 rounded-lg whitespace-nowrap"
                            >
                              Confirmar
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteCategoryId(null)}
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
                                setEditingCategoryId(cat.id);
                                setEditCategoryName(cat.name);
                              }}
                              aria-label={`Editar categoria ${cat.name}`}
                              className="min-h-[36px] px-2.5 inline-flex items-center gap-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg whitespace-nowrap"
                            >
                              <Pencil className="w-3.5 h-3.5 shrink-0" />
                              Editar
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteCategoryId(cat.id)}
                              aria-label={`Excluir categoria ${cat.name}`}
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
