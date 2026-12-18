import { History, Pencil, Trash2 } from 'lucide-react';
import { formatProductQtyText } from '@/src/hooks/useProductsCatalog';
import { formatBRL, formatIngredientNormalizedCost } from '@/src/utils/ledger';
import type { Ingredient, IngredientPriceHistoryEntry } from '@/src/types/ledger';

interface IngredientsMobileListProps {
  canEdit: boolean;
  filteredIngredients: Ingredient[];
  confirmDeleteIngId: string | null;
  setConfirmDeleteIngId: (id: string | null) => void;
  recipeCountByIngredientId: Map<string, Set<string>>;
  historyByIngredientId: Map<string, IngredientPriceHistoryEntry[]>;
  onOpenEditIngredient: (ing: Ingredient) => void;
  onOpenHistoryModal: (ing: Ingredient) => void;
  onDeleteIngredient: (ingredientId: string) => Promise<void>;
}

/**
 * Lista responsiva em cartões de ingredientes exibida em telas menores que `md`.
 */
export function IngredientsMobileList({
  canEdit,
  filteredIngredients,
  confirmDeleteIngId,
  setConfirmDeleteIngId,
  recipeCountByIngredientId,
  historyByIngredientId,
  onOpenEditIngredient,
  onOpenHistoryModal,
  onDeleteIngredient,
}: IngredientsMobileListProps) {
  return (
    <div className="md:hidden divide-y divide-slate-100">
      {filteredIngredients.map((ing) => {
        const usedCount = recipeCountByIngredientId.get(ing.id)?.size ?? 0;
        const histCount = historyByIngredientId.get(ing.id)?.length ?? 0;
        return (
          <div key={ing.id} className="p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-semibold text-slate-900 truncate">{ing.name}</p>
                <p className="text-xs text-slate-500 mt-0.5">
                  Ref.: {formatProductQtyText(ing.packageQuantity)} {ing.unit} · {usedCount}{' '}
                  {usedCount === 1 ? 'receita' : 'receitas'}
                </p>
                {ing.notes && <p className="text-xs text-slate-500 mt-0.5">{ing.notes}</p>}
              </div>
              <div className="text-right shrink-0">
                <span className="text-base font-mono tabular-nums font-semibold text-slate-900">
                  {formatBRL(ing.packagePriceCents)}
                </span>
                <span className="block text-[11px] font-mono tabular-nums text-slate-500">
                  {formatIngredientNormalizedCost(ing.packagePriceCents, ing.packageQuantity, ing.unit)}
                </span>
              </div>
            </div>

            {confirmDeleteIngId === ing.id ? (
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => void onDeleteIngredient(ing.id)}
                  className="flex-1 min-h-[44px] px-3 py-2 text-xs font-medium text-white bg-red-700 rounded-lg"
                >
                  Confirmar Exclusão
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDeleteIngId(null)}
                  className="min-h-[44px] px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg"
                >
                  Cancelar
                </button>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => onOpenHistoryModal(ing)}
                  className="min-h-[44px] px-3 inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg"
                >
                  <History className="w-3.5 h-3.5" />
                  Histórico ({histCount})
                </button>
                {canEdit && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenEditIngredient(ing)}
                      className="min-h-[44px] px-3 inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      Editar
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteIngId(ing.id)}
                      aria-label={`Excluir ${ing.name}`}
                      className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-slate-600 bg-white border border-slate-200 rounded-lg"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
