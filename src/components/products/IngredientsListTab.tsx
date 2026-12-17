import { History, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { formatProductQtyText } from '@/src/hooks/useProductsCatalog';
import { formatBRL, formatIngredientNormalizedCost } from '@/src/utils/ledger';
import type { Ingredient, IngredientPriceHistoryEntry } from '@/src/types/ledger';

interface IngredientsListTabProps {
  loading: boolean;
  canEdit: boolean;
  totalIngredientsCount: number;
  filteredIngredients: Ingredient[];
  ingSearch: string;
  setIngSearch: (val: string) => void;
  purchaseSuccessMessage: string | null;
  setPurchaseSuccessMessage: (msg: string | null) => void;
  ingActionError: string | null;
  setIngActionError: (err: string | null) => void;
  confirmDeleteIngId: string | null;
  setConfirmDeleteIngId: (id: string | null) => void;
  recipeCountByIngredientId: Map<string, Set<string>>;
  historyByIngredientId: Map<string, IngredientPriceHistoryEntry[]>;
  onOpenCreateIngredient: () => void;
  onOpenEditIngredient: (ing: Ingredient) => void;
  onOpenHistoryModal: (ing: Ingredient) => void;
  onDeleteIngredient: (ingredientId: string) => Promise<void>;
}

/**
 * Aba de Ingredientes da página de Produtos, exibindo busca, histórico e gestão de preços de referência.
 */
export function IngredientsListTab({
  loading,
  canEdit,
  totalIngredientsCount,
  filteredIngredients,
  ingSearch,
  setIngSearch,
  purchaseSuccessMessage,
  setPurchaseSuccessMessage,
  ingActionError,
  setIngActionError,
  confirmDeleteIngId,
  setConfirmDeleteIngId,
  recipeCountByIngredientId,
  historyByIngredientId,
  onOpenCreateIngredient,
  onOpenEditIngredient,
  onOpenHistoryModal,
  onDeleteIngredient,
}: IngredientsListTabProps) {
  return (
    <>
      {purchaseSuccessMessage && (
        <div className="p-3 text-sm text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-lg flex items-center justify-between gap-2">
          <span>{purchaseSuccessMessage}</span>
          <button
            type="button"
            onClick={() => setPurchaseSuccessMessage(null)}
            aria-label="Fechar confirmação"
            className="text-emerald-700 hover:text-emerald-900 p-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {ingActionError && (
        <div className="p-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg flex items-center justify-between gap-2">
          <span>{ingActionError}</span>
          <button
            type="button"
            onClick={() => setIngActionError(null)}
            aria-label="Fechar aviso"
            className="text-red-700 hover:text-red-900 p-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={ingSearch}
            onChange={(e) => setIngSearch(e.target.value)}
            placeholder="Buscar ingrediente por nome ou observação..."
            className="w-full min-h-[44px] sm:min-h-0 pl-9 pr-3 py-2 text-base sm:text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
        </div>

        <p className="text-xs text-slate-500">
          Ao atualizar o preço de um ingrediente, o histórico é salvo e as receitas vinculadas recalculam o custo automaticamente.
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {loading ? (
          <div className="divide-y divide-slate-100">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-12 px-4 flex items-center justify-between gap-4 animate-pulse">
                <div className="h-4 w-48 bg-slate-100 rounded" />
                <div className="h-4 w-28 bg-slate-100 rounded" />
              </div>
            ))}
          </div>
        ) : filteredIngredients.length === 0 ? (
          <div className="py-14 px-6 text-center space-y-3">
            <p className="text-base font-medium text-slate-900">
              {totalIngredientsCount === 0 ? 'Nenhum ingrediente cadastrado' : 'Nenhum ingrediente encontrado'}
            </p>
            <p className="text-sm text-slate-500 max-w-md mx-auto">
              {totalIngredientsCount === 0
                ? 'Cadastre seus insumos com medida de embalagem e preço pago para montar receitas e calcular o custo real dos produtos.'
                : 'Tente limpar a busca para visualizar todos os ingredientes.'}
            </p>
            {totalIngredientsCount === 0 && canEdit && (
              <button
                type="button"
                onClick={onOpenCreateIngredient}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors"
              >
                <Plus className="w-4 h-4" />
                Cadastrar Primeiro Ingrediente
              </button>
            )}
          </div>
        ) : (
          <>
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
                              <button
                                type="button"
                                onClick={() => void onDeleteIngredient(ing.id)}
                                className="text-xs font-medium text-red-700 hover:underline"
                              >
                                Confirmar
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteIngId(null)}
                                className="text-xs text-slate-500 hover:text-slate-800"
                              >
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
                                  <button
                                    type="button"
                                    onClick={() => onOpenEditIngredient(ing)}
                                    aria-label={`Editar ${ing.name}`}
                                    className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-100"
                                  >
                                    <Pencil className="w-4 h-4" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteIngId(ing.id)}
                                    aria-label={`Excluir ${ing.name}`}
                                    className="p-1.5 text-slate-500 hover:text-red-700 rounded-md hover:bg-red-50"
                                  >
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
          </>
        )}
      </div>
    </>
  );
}
