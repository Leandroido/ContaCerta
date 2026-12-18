import { History, Pencil, Trash2 } from 'lucide-react';
import { formatProductQtyText } from '@/src/hooks/useProductsCatalog';
import { formatBRL, formatIngredientNormalizedCost } from '@/src/utils/ledger';
import type { Ingredient, IngredientPriceHistoryEntry } from '@/src/types/ledger';

interface IngredientsDesktopTableProps {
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
 * Tabela desktop de ingredientes com custo normalizado, contagem de receitas e ações rápidas.
 */
export function IngredientsDesktopTable({
  canEdit,
  filteredIngredients,
  confirmDeleteIngId,
  setConfirmDeleteIngId,
  recipeCountByIngredientId,
  historyByIngredientId,
  onOpenEditIngredient,
  onOpenHistoryModal,
  onDeleteIngredient,
}: IngredientsDesktopTableProps) {
  return (
    <div className="hidden md:block overflow-x-auto">
      <table className="w-full text-left border-collapse">
        <thead>
          <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
            <th className="py-2.5 px-4">Ingrediente</th>
            <th className="py-2.5 px-4 text-right">Medida Ref.</th>
            <th className="py-2.5 px-4 text-right">Preço Ref.</th>
            <th className="py-2.5 px-4 text-right">Custo Unit.</th>
            <th className="py-2.5 px-4">Receitas</th>
            <th className="py-2.5 px-4 text-right">Ações</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 text-sm">
          {filteredIngredients.map((ing) => {
            const usedCount = recipeCountByIngredientId.get(ing.id)?.size ?? 0;
            const histCount = historyByIngredientId.get(ing.id)?.length ?? 0;
            return (
              <tr key={ing.id} className="hover:bg-slate-50 transition-colors">
                <td className="py-2.5 px-4">
                  <div className="font-medium text-slate-900">{ing.name}</div>
                  {ing.notes && <div className="text-xs text-slate-500 truncate max-w-xs">{ing.notes}</div>}
                </td>
                <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                  {formatProductQtyText(ing.packageQuantity)} {ing.unit}
                </td>
                <td className="py-2.5 px-4 text-right font-mono tabular-nums font-medium text-slate-900 whitespace-nowrap">
                  {formatBRL(ing.packagePriceCents)}
                </td>
                <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap">
                  {formatIngredientNormalizedCost(ing.packagePriceCents, ing.packageQuantity, ing.unit)}
                </td>
                <td className="py-2.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                  {usedCount} {usedCount === 1 ? 'produto' : 'produtos'}
                </td>
                <td className="py-2.5 px-4 text-right whitespace-nowrap">
                  {confirmDeleteIngId === ing.id ? (
                    <div className="inline-flex items-center gap-2">
                      <button type="button" onClick={() => void onDeleteIngredient(ing.id)} className="text-xs font-medium text-red-700 hover:underline">
                        Confirmar
                      </button>
                      <button type="button" onClick={() => setConfirmDeleteIngId(null)} className="text-xs text-slate-500 hover:text-slate-800">
                        Cancelar
                      </button>
                    </div>
                  ) : (
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onOpenHistoryModal(ing)}
                        title="Ver histórico de preços"
                        className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md"
                      >
                        <History className="w-3.5 h-3.5" />
                        {histCount}
                      </button>
                      {canEdit && (
                        <>
                          <button type="button" onClick={() => onOpenEditIngredient(ing)} aria-label={`Editar ${ing.name}`} className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-100">
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button type="button" onClick={() => setConfirmDeleteIngId(ing.id)} aria-label={`Excluir ${ing.name}`} className="p-1.5 text-slate-500 hover:text-red-700 rounded-md hover:bg-red-50">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
