import { Plus, Search, X } from 'lucide-react';
import { IngredientsMobileList } from '@/src/components/products/ingredients/IngredientsMobileList';
import { IngredientsDesktopTable } from '@/src/components/products/ingredients/IngredientsDesktopTable';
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
export function IngredientsListTab(props: IngredientsListTabProps) {
  return (
    <>
      {props.purchaseSuccessMessage && (
        <div className="p-3 text-sm text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-lg flex items-center justify-between gap-2">
          <span>{props.purchaseSuccessMessage}</span>
          <button type="button" onClick={() => props.setPurchaseSuccessMessage(null)} aria-label="Fechar confirmação" className="text-emerald-700 hover:text-emerald-900 p-1">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {props.ingActionError && (
        <div className="p-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg flex items-center justify-between gap-2">
          <span>{props.ingActionError}</span>
          <button type="button" onClick={() => props.setIngActionError(null)} aria-label="Fechar aviso" className="text-red-700 hover:text-red-900 p-1">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={props.ingSearch}
            onChange={(e) => props.setIngSearch(e.target.value)}
            placeholder="Buscar ingrediente por nome ou observação..."
            className="w-full min-h-[44px] sm:min-h-0 pl-9 pr-3 py-2 text-base sm:text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
        </div>
        <p className="text-xs text-slate-500">
          Ao atualizar o preço de um ingrediente, o histórico é salvo e as receitas vinculadas recalculam o custo automaticamente.
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {props.loading ? (
          <div className="divide-y divide-slate-100">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-12 px-4 flex items-center justify-between gap-4 animate-pulse">
                <div className="h-4 w-48 bg-slate-100 rounded" />
                <div className="h-4 w-28 bg-slate-100 rounded" />
              </div>
            ))}
          </div>
        ) : props.filteredIngredients.length === 0 ? (
          <div className="py-14 px-6 text-center space-y-3">
            <p className="text-base font-medium text-slate-900">
              {props.totalIngredientsCount === 0 ? 'Nenhum ingrediente cadastrado' : 'Nenhum ingrediente encontrado'}
            </p>
            <p className="text-sm text-slate-500 max-w-md mx-auto">
              {props.totalIngredientsCount === 0
                ? 'Cadastre seus insumos com medida de embalagem e preço pago para montar receitas e calcular o custo real dos produtos.'
                : 'Tente limpar a busca para visualizar todos os ingredientes.'}
            </p>
            {props.totalIngredientsCount === 0 && props.canEdit && (
              <button
                type="button"
                onClick={props.onOpenCreateIngredient}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors"
              >
                <Plus className="w-4 h-4" />
                Cadastrar Primeiro Ingrediente
              </button>
            )}
          </div>
        ) : (
          <>
            <IngredientsMobileList {...props} />
            <IngredientsDesktopTable {...props} />
          </>
        )}
      </div>
    </>
  );
}
