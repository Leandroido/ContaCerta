import React, { useMemo } from 'react';
import { Plus } from 'lucide-react';
import { SettingsCategoryRow } from '@/src/components/settings/SettingsCategoryRow';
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
  const usageCountByName = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of products) {
      const key = p.category.trim().toLowerCase();
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return counts;
  }, [products]);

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
            const usageCount = usageCountByName.get(cat.name.trim().toLowerCase()) ?? 0;
            return (
              <SettingsCategoryRow
                key={cat.id}
                category={cat}
                usageCount={usageCount}
                canEditCatalogs={canEditCatalogs}
                savingCategory={savingCategory}
                isEditing={editingCategoryId === cat.id}
                isDeleting={confirmDeleteCategoryId === cat.id}
                editCategoryName={editCategoryName}
                onEditNameChange={setEditCategoryName}
                onStartEdit={() => {
                  setCatalogFeedback(null);
                  setEditingCategoryId(cat.id);
                  setEditCategoryName(cat.name);
                }}
                onCancelEdit={() => setEditingCategoryId(null)}
                onSaveEdit={onSaveCategoryEdit}
                onRequestDelete={() => setConfirmDeleteCategoryId(cat.id)}
                onCancelDelete={() => setConfirmDeleteCategoryId(null)}
                onConfirmDelete={onDeleteCategoryConfirm}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
