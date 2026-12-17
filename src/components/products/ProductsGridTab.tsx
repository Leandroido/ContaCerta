import { CheckCircle2, Copy, Layers, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { formatProductQtyText } from '@/src/hooks/useProductsCatalog';
import { formatBRL, KIT_PRICING_MODE_LABELS } from '@/src/utils/ledger';
import type { Ingredient, KitItem, Product, RecipeItem } from '@/src/types/ledger';

interface ProductsGridTabProps {
  loading: boolean;
  canEdit: boolean;
  totalProductsCount: number;
  filteredProducts: Product[];
  search: string;
  setSearch: (val: string) => void;
  categoryFilter: string;
  setCategoryFilter: (val: string) => void;
  categoryOptions: string[];
  statusFilter: 'all' | 'active' | 'inactive';
  setStatusFilter: (val: 'all' | 'active' | 'inactive') => void;
  actionError: string | null;
  setActionError: (err: string | null) => void;
  confirmDeleteId: string | null;
  setConfirmDeleteId: (id: string | null) => void;
  recipeItemsByProductId: Map<string, RecipeItem[]>;
  kitItemsByKitId: Map<string, KitItem[]>;
  productsById: Map<string, Product>;
  ingredientsById: Map<string, Ingredient>;
  onOpenCreateProduct: () => void;
  onOpenDuplicateProduct: (product: Product) => void;
  onOpenEditProduct: (product: Product) => void;
  onToggleActive: (product: Product) => Promise<void>;
  onToggleShowInSales: (product: Product) => Promise<void>;
  onDeleteProduct: (productId: string) => Promise<void>;
}

/**
 * Aba de grade de Produtos e Kits da página de Produtos, com filtros, custos, margens e ações.
 */
export function ProductsGridTab({
  loading,
  canEdit,
  totalProductsCount,
  filteredProducts,
  search,
  setSearch,
  categoryFilter,
  setCategoryFilter,
  categoryOptions,
  statusFilter,
  setStatusFilter,
  actionError,
  setActionError,
  confirmDeleteId,
  setConfirmDeleteId,
  recipeItemsByProductId,
  kitItemsByKitId,
  productsById,
  ingredientsById,
  onOpenCreateProduct,
  onOpenDuplicateProduct,
  onOpenEditProduct,
  onToggleActive,
  onToggleShowInSales,
  onDeleteProduct,
}: ProductsGridTabProps) {
  return (
    <>
      {actionError && (
        <div className="p-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg flex items-center justify-between gap-2">
          <span>{actionError}</span>
          <button
            type="button"
            onClick={() => setActionError(null)}
            aria-label="Fechar aviso"
            className="text-red-700 hover:text-red-900 p-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Filters & Search */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nome, código ou categoria..."
            className="w-full min-h-[44px] sm:min-h-0 pl-9 pr-3 py-2 text-base sm:text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filtrar por categoria"
            className="flex-1 sm:flex-none min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-sm bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-900"
          >
            <option value="all">Todas as categorias</option>
            {categoryOptions.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <div className="flex-1 sm:flex-none flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(
              [
                { id: 'all', label: 'Todos' },
                { id: 'active', label: 'Ativos' },
                { id: 'inactive', label: 'Inativos' },
              ] as const
            ).map((tabItem) => (
              <button
                key={tabItem.id}
                type="button"
                onClick={() => setStatusFilter(tabItem.id)}
                className={`flex-1 sm:flex-none min-h-[40px] sm:min-h-0 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  statusFilter === tabItem.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tabItem.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Products Responsive Grid */}
      {loading ? (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden divide-y divide-slate-100">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-14 px-4 flex items-center justify-between gap-4 animate-pulse">
              <div className="h-4 w-48 bg-slate-100 rounded" />
              <div className="h-4 w-24 bg-slate-100 rounded" />
              <div className="h-4 w-20 bg-slate-100 rounded" />
            </div>
          ))}
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl py-14 px-6 text-center space-y-3">
          <p className="text-base font-medium text-slate-900">
            {totalProductsCount === 0 ? 'Nenhum produto cadastrado' : 'Nenhum produto encontrado com esses filtros'}
          </p>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            {totalProductsCount === 0
              ? 'Cadastre seus produtos com unidade, preço de venda e receita para acompanhar o custo e o lucro.'
              : 'Tente limpar a busca ou alterar o filtro de status ou categoria.'}
          </p>
          {totalProductsCount === 0 && canEdit && (
            <button
              type="button"
              onClick={onOpenCreateProduct}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors"
            >
              <Plus className="w-4 h-4" />
              Cadastrar Primeiro Produto
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredProducts.map((product) => {
            const productRecipes = recipeItemsByProductId.get(product.id) ?? [];
            const productKitLines = kitItemsByKitId.get(product.id) ?? [];
            const kitSummaryLabel = product.isKit
              ? KIT_PRICING_MODE_LABELS[product.kitPricingMode ?? 'sum']
              : null;
            const kitComponentsList = product.isKit
              ? productKitLines.map((line) => {
                  const comp = productsById.get(line.componentProductId);
                  const compName = comp?.name ?? line.componentProductNameSnapshot;
                  const compUnit = comp?.unit ?? line.componentUnitSnapshot;
                  return `${formatProductQtyText(line.quantity)} ${compUnit} ${compName}`;
                })
              : [];
            const recipeIngredientsList = productRecipes.map((line) => {
              const ing = ingredientsById.get(line.ingredientId);
              const ingName = ing?.name ?? line.ingredientNameSnapshot;
              return `${formatProductQtyText(line.quantity)} ${line.unit} ${ingName}`;
            });
            const hasCost = product.costPriceCents !== undefined;
            const unitProfitCents = hasCost ? product.unitPriceCents - product.costPriceCents! : null;
            const marginPct =
              unitProfitCents !== null && product.unitPriceCents > 0
                ? Math.round((unitProfitCents / product.unitPriceCents) * 1000) / 10
                : null;

            return (
              <article
                key={product.id}
                className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col justify-between gap-4 hover:border-slate-300 transition-colors min-w-0"
              >
                <div className="space-y-3 min-w-0">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1 space-y-1">
                      <h3 className="font-semibold text-base text-slate-900 break-words leading-snug">
                        {product.name}
                      </h3>
                      <div className="text-xs text-slate-500 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        {product.sku && <span className="font-mono text-slate-700">Código: {product.sku}</span>}
                        <span>Categoria: {product.category}</span>
                        <span>Unidade: {product.unit}</span>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="text-base sm:text-lg font-mono tabular-nums font-bold text-slate-900">
                        {formatBRL(product.unitPriceCents)}
                      </span>
                      <span className="block text-[11px] text-slate-500">por {product.unit}</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 p-2.5 bg-slate-50 border border-slate-100 rounded-lg text-xs">
                    <div className="min-w-0">
                      <span className="block text-[11px] text-slate-500">Custo Unit.</span>
                      <span className="font-mono tabular-nums font-semibold text-slate-900 break-words">
                        {hasCost ? formatBRL(product.costPriceCents!) : '—'}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <span className="block text-[11px] text-slate-500">Preço Venda</span>
                      <span className="font-mono tabular-nums font-semibold text-slate-900 break-words">
                        {formatBRL(product.unitPriceCents)}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <span className="block text-[11px] text-slate-500">Lucro Unit.</span>
                      {unitProfitCents !== null ? (
                        <span
                          className={`font-mono tabular-nums font-semibold break-words ${
                            unitProfitCents < 0
                              ? 'text-red-700'
                              : unitProfitCents > 0
                                ? 'text-emerald-700'
                                : 'text-slate-700'
                          }`}
                        >
                          {formatBRL(unitProfitCents)}
                          {marginPct !== null ? ` (${marginPct.toFixed(1).replace('.', ',')}%)` : ''}
                        </span>
                      ) : (
                        <span className="font-mono text-slate-400">—</span>
                      )}
                    </div>
                  </div>

                  <div className="space-y-1.5 text-xs text-slate-600 min-w-0">
                    {product.isKit ? (
                      <>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-slate-700">
                          <span className="inline-flex items-center gap-1 font-medium text-slate-900">
                            <Layers className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                            Kit · {productKitLines.length}{' '}
                            {productKitLines.length === 1 ? 'produto' : 'produtos'}
                            {recipeIngredientsList.length > 0 && (
                              <>
                                {' · '}
                                {recipeIngredientsList.length}{' '}
                                {recipeIngredientsList.length === 1 ? 'ingrediente' : 'ingredientes'}
                              </>
                            )}
                          </span>
                          {kitSummaryLabel && <span>· {kitSummaryLabel}</span>}
                        </div>
                        {kitComponentsList.length > 0 && (
                          <p className="text-xs text-slate-600 leading-relaxed break-words">
                            <span className="font-medium text-slate-700">Itens do kit:</span>{' '}
                            {kitComponentsList.join(' · ')}
                          </p>
                        )}
                        {recipeIngredientsList.length > 0 && (
                          <p className="text-xs text-slate-600 leading-relaxed break-words">
                            <span className="font-medium text-slate-700">Ingredientes adicionados:</span>{' '}
                            {recipeIngredientsList.join(' · ')}
                          </p>
                        )}
                      </>
                    ) : productRecipes.length > 0 ? (
                      <>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          {product.recipeCompleted ? (
                            <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                              Receita concluída
                            </span>
                          ) : (
                            <span className="font-medium text-slate-700">Receita em rascunho</span>
                          )}
                          <span>
                            · {productRecipes.length}{' '}
                            {productRecipes.length === 1 ? 'ingrediente' : 'ingredientes'}
                          </span>
                          <span>
                            · Rendimento: {formatProductQtyText(product.recipeYield ?? 1)} {product.unit}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 leading-relaxed break-words">
                          <span className="font-medium text-slate-700">Ingredientes:</span>{' '}
                          {recipeIngredientsList.join(' · ')}
                        </p>
                      </>
                    ) : hasCost ? (
                      <p className="text-xs text-slate-500">Custo unitário informado manualmente</p>
                    ) : (
                      <p className="text-xs text-slate-400">Sem receita ou custo vinculado</p>
                    )}

                    {!product.isKit && product.recipeNotes && (
                      <p className="text-xs text-slate-600 leading-relaxed break-words whitespace-pre-line bg-slate-50/70 border border-slate-100 rounded-md px-2.5 py-1.5">
                        <span className="font-medium text-slate-700">Obs. da receita:</span>{' '}
                        {product.recipeNotes}
                      </p>
                    )}
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 space-y-2.5">
                  {confirmDeleteId === product.id ? (
                    <div className="flex items-center justify-end gap-2">
                      <span className="text-xs text-slate-600 mr-auto">Excluir este produto?</span>
                      <button
                        type="button"
                        onClick={() => void onDeleteProduct(product.id)}
                        className="min-h-[38px] px-3 py-1.5 text-xs font-medium text-white bg-red-700 hover:bg-red-800 rounded-lg"
                      >
                        Confirmar Exclusão
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="min-h-[38px] px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
                      >
                        Cancelar
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        {canEdit ? (
                          <button
                            type="button"
                            onClick={() => void onToggleActive(product)}
                            className={`min-h-[36px] px-2.5 py-1 text-xs font-medium bg-slate-100 hover:bg-slate-200 rounded-md transition-colors ${
                              product.active ? 'text-emerald-700' : 'text-slate-500'
                            }`}
                          >
                            {product.active ? 'Ativo' : 'Inativo'}
                          </button>
                        ) : (
                          <span
                            className={`text-xs font-medium ${
                              product.active ? 'text-emerald-700' : 'text-slate-400'
                            }`}
                          >
                            {product.active ? 'Ativo' : 'Inativo'}
                          </span>
                        )}

                        {canEdit ? (
                          <button
                            type="button"
                            onClick={() => void onToggleShowInSales(product)}
                            className={`min-h-[36px] text-xs font-medium underline-offset-2 hover:underline ${
                              product.showInSales !== false
                                ? 'text-slate-600 hover:text-slate-900'
                                : 'text-amber-700'
                            }`}
                          >
                            {product.showInSales !== false ? 'Exibir em Nova Venda' : 'Oculto em Nova Venda'}
                          </button>
                        ) : (
                          <span
                            className={`text-xs ${
                              product.showInSales !== false ? 'text-slate-500' : 'text-amber-700 font-medium'
                            }`}
                          >
                            {product.showInSales !== false ? 'Em Nova Venda' : 'Oculto em Nova Venda'}
                          </span>
                        )}
                      </div>

                      {canEdit && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onOpenDuplicateProduct(product)}
                            aria-label={`Duplicar ${product.name}`}
                            title="Duplicar produto"
                            className="min-h-[38px] px-2.5 py-1.5 inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors"
                          >
                            <Copy className="w-3.5 h-3.5" />
                            Duplicar
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenEditProduct(product)}
                            aria-label={`Editar ${product.name}`}
                            title="Editar produto"
                            className="min-h-[38px] px-2.5 py-1.5 inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            Editar
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(product.id)}
                            aria-label={`Excluir ${product.name}`}
                            title="Excluir produto"
                            className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center text-slate-500 hover:text-red-700 bg-white border border-slate-200 hover:border-red-200 hover:bg-red-50 rounded-lg transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </>
  );
}
