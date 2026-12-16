import { CheckCircle2, Copy, History, Layers, Pencil, Plus, Search, ShoppingBag, Trash2, X } from 'lucide-react';
import { IngredientFormModal } from '@/src/components/IngredientFormModal';
import { IngredientHistoryModal } from '@/src/components/IngredientHistoryModal';
import { IngredientPurchaseModal } from '@/src/components/IngredientPurchaseModal';
import { KitModal } from '@/src/components/KitModal';
import { ProductFormModal } from '@/src/components/ProductFormModal';
import { formatProductQtyText, useProductsCatalog } from '@/src/hooks/useProductsCatalog';
import type { IngredientPurchaseInput } from '@/src/utils/ingredientAnalytics';
import {
  formatBRL,
  formatIngredientNormalizedCost,
  KIT_PRICING_MODE_LABELS,
} from '@/src/utils/ledger';
import type {
  CustomUnit,
  CustomUnitInput,
  Ingredient,
  IngredientInput,
  IngredientPriceHistoryEntry,
  KitItem,
  KitItemInput,
  KitPricingMode,
  Product,
  ProductCategory,
  ProductCategoryInput,
  ProductInput,
  RecipeItem,
  RecipeItemInput,
} from '@/src/types/ledger';

interface ProductsPageProps {
  loading: boolean;
  canEdit: boolean;
  products: Product[];
  categories?: ProductCategory[];
  customUnits: CustomUnit[];
  ingredients: Ingredient[];
  ingredientPriceHistory: IngredientPriceHistoryEntry[];
  recipeItems: RecipeItem[];
  kitItems: KitItem[];
  loadingPriceHistory?: boolean;
  onLoadIngredientHistory?: (ingredientId: string) => Promise<void>;
  onSaveProductWithRecipe: (opts: {
    productId?: string;
    product: ProductInput;
    recipeItems: RecipeItemInput[];
    recipeYield: number;
    recipeNotes?: string;
    recipeCompleted?: boolean;
  }) => Promise<string>;
  onSaveProductWithKit: (opts: {
    productId?: string;
    name: string;
    sku: string;
    category: string;
    unit: string;
    unitPriceCents: number;
    active: boolean;
    showInSales: boolean;
    pricingMode: KitPricingMode;
    items: KitItemInput[];
    ingredientItems?: RecipeItemInput[];
  }) => Promise<string>;
  onToggleActive: (product: Product) => Promise<void>;
  onToggleShowInSales: (product: Product) => Promise<void>;
  onDeleteProduct: (productId: string) => Promise<void>;
  onCreateCategory?: (input: ProductCategoryInput) => Promise<ProductCategory>;
  onCreateCustomUnit?: (input: CustomUnitInput) => Promise<CustomUnit>;
  onCreateIngredient: (input: IngredientInput) => Promise<string>;
  onUpdateIngredient: (
    ingredientId: string,
    input: IngredientInput,
    options?: { forceLogHistory?: boolean }
  ) => Promise<void>;
  onDeleteIngredient: (ingredientId: string) => Promise<void>;
  onRegisterIngredientsPurchase: (input: IngredientPurchaseInput) => Promise<{
    updatedIngredientsCount: number;
    affectedProductsCount: number;
    totalSpentCents: number;
  }>;
}

/**
 * Página de gestão do catálogo de Produtos, Kits, Receitas (Fichas Técnicas) e Ingredientes.
 */
export function ProductsPage({
  loading,
  canEdit,
  products,
  categories = [],
  customUnits,
  ingredients,
  ingredientPriceHistory,
  recipeItems,
  kitItems,
  loadingPriceHistory = false,
  onLoadIngredientHistory,
  onSaveProductWithRecipe,
  onSaveProductWithKit,
  onToggleActive,
  onToggleShowInSales,
  onDeleteProduct,
  onCreateCategory,
  onCreateCustomUnit,
  onCreateIngredient,
  onUpdateIngredient,
  onDeleteIngredient,
  onRegisterIngredientsPurchase,
}: ProductsPageProps) {
  const catalog = useProductsCatalog({
    products,
    categories,
    customUnits,
    ingredients,
    ingredientPriceHistory,
    recipeItems,
    kitItems,
    onLoadIngredientHistory,
    onSaveProductWithRecipe,
    onToggleActive,
    onToggleShowInSales,
    onDeleteProduct,
    onCreateIngredient,
    onUpdateIngredient,
    onDeleteIngredient,
  });

  return (
    <div className="flex flex-col gap-6">
      <div
        className={
          canEdit
            ? 'sticky top-0 z-30 -mx-4 px-4 sm:-mx-8 sm:px-8 -mt-2 pt-2 pb-3 bg-slate-50/95 backdrop-blur-sm border-b border-slate-200/80 flex flex-col md:flex-row md:items-end justify-between gap-3 md:gap-4'
            : 'hidden md:flex md:items-end justify-between gap-4'
        }
      >
        <div className="hidden md:block">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Produtos, Receitas e Custos</h1>
          <p className="text-sm text-slate-600 mt-1">
            Gerencie preços de venda, receitas por ingrediente e histórico de preços para cálculo automático do custo.
          </p>
        </div>

        {canEdit && (
          <div className="grid grid-cols-2 sm:flex sm:flex-row items-center gap-2 shrink-0">
            {catalog.viewTab === 'ingredients' ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    catalog.setPurchaseSuccessMessage(null);
                    catalog.setPurchaseModalOpen(true);
                  }}
                  className="w-full sm:w-auto min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 sm:gap-2 px-2.5 sm:px-4 py-2 text-xs sm:text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors text-center leading-tight sm:whitespace-nowrap shrink-0"
                >
                  <ShoppingBag className="w-4 h-4 shrink-0" />
                  <span>Registrar Compra</span>
                </button>
                <button
                  type="button"
                  onClick={catalog.openCreateIngredientModal}
                  className="w-full sm:w-auto min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 sm:gap-2 px-2.5 sm:px-4 py-2 text-xs sm:text-sm font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors text-center leading-tight sm:whitespace-nowrap shrink-0"
                >
                  <Plus className="w-4 h-4 shrink-0" />
                  <span>Cadastrar Ingrediente</span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={catalog.openCreateKitModal}
                  className="w-full sm:w-auto min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 sm:gap-2 px-2.5 sm:px-4 py-2 text-xs sm:text-sm font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors text-center leading-tight sm:whitespace-nowrap shrink-0"
                >
                  <Layers className="w-4 h-4 shrink-0" />
                  <span>Cadastrar Kit</span>
                </button>
                <button
                  type="button"
                  onClick={catalog.openCreateProductModal}
                  className="w-full sm:w-auto min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 sm:gap-2 px-2.5 sm:px-4 py-2 text-xs sm:text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors text-center leading-tight sm:whitespace-nowrap shrink-0"
                >
                  <Plus className="w-4 h-4 shrink-0" />
                  <span>Cadastrar Produto</span>
                </button>
              </>
            )}
          </div>
        )}
      </div>

      {/* Sub-section Switcher */}
      <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start w-full sm:w-auto">
        <button
          type="button"
          onClick={() => catalog.setViewTab('products')}
          className={`flex-1 sm:flex-none min-h-[40px] sm:min-h-0 px-4 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
            catalog.viewTab === 'products' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Produtos ({products.length})
        </button>
        <button
          type="button"
          onClick={() => catalog.setViewTab('ingredients')}
          className={`flex-1 sm:flex-none min-h-[40px] sm:min-h-0 px-4 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
            catalog.viewTab === 'ingredients' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Ingredientes ({ingredients.length})
        </button>
      </div>

      {catalog.viewTab === 'products' ? (
        <>
          {catalog.actionError && (
            <div className="p-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg flex items-center justify-between gap-2">
              <span>{catalog.actionError}</span>
              <button
                type="button"
                onClick={() => catalog.setActionError(null)}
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
                value={catalog.search}
                onChange={(e) => catalog.setSearch(e.target.value)}
                placeholder="Buscar por nome, código ou categoria..."
                className="w-full min-h-[44px] sm:min-h-0 pl-9 pr-3 py-2 text-base sm:text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <select
                value={catalog.categoryFilter}
                onChange={(e) => catalog.setCategoryFilter(e.target.value)}
                aria-label="Filtrar por categoria"
                className="flex-1 sm:flex-none min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-sm bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-900"
              >
                <option value="all">Todas as categorias</option>
                {catalog.categoryOptions.map((cat) => (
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
                    onClick={() => catalog.setStatusFilter(tabItem.id)}
                    className={`flex-1 sm:flex-none min-h-[40px] sm:min-h-0 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      catalog.statusFilter === tabItem.id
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
          ) : catalog.filteredProducts.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl py-14 px-6 text-center space-y-3">
              <p className="text-base font-medium text-slate-900">
                {products.length === 0 ? 'Nenhum produto cadastrado' : 'Nenhum produto encontrado com esses filtros'}
              </p>
              <p className="text-sm text-slate-500 max-w-md mx-auto">
                {products.length === 0
                  ? 'Cadastre seus produtos com unidade, preço de venda e receita para acompanhar o custo e o lucro.'
                  : 'Tente limpar a busca ou alterar o filtro de status ou categoria.'}
              </p>
              {products.length === 0 && canEdit && (
                <button
                  type="button"
                  onClick={catalog.openCreateProductModal}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  Cadastrar Primeiro Produto
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {catalog.filteredProducts.map((product) => {
                const productRecipes = catalog.recipeItemsByProductId.get(product.id) ?? [];
                const productKitLines = catalog.kitItemsByKitId.get(product.id) ?? [];
                const kitSummaryLabel = product.isKit
                  ? KIT_PRICING_MODE_LABELS[product.kitPricingMode ?? 'sum']
                  : null;
                const kitComponentsList = product.isKit
                  ? productKitLines.map((line) => {
                      const comp = catalog.productsById.get(line.componentProductId);
                      const compName = comp?.name ?? line.componentProductNameSnapshot;
                      const compUnit = comp?.unit ?? line.componentUnitSnapshot;
                      return `${formatProductQtyText(line.quantity)} ${compUnit} ${compName}`;
                    })
                  : [];
                const recipeIngredientsList = productRecipes.map((line) => {
                  const ing = catalog.ingredientsById.get(line.ingredientId);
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
                      {catalog.confirmDeleteId === product.id ? (
                        <div className="flex items-center justify-end gap-2">
                          <span className="text-xs text-slate-600 mr-auto">Excluir este produto?</span>
                          <button
                            type="button"
                            onClick={() => void catalog.handleDeleteProduct(product.id)}
                            className="min-h-[38px] px-3 py-1.5 text-xs font-medium text-white bg-red-700 hover:bg-red-800 rounded-lg"
                          >
                            Confirmar Exclusão
                          </button>
                          <button
                            type="button"
                            onClick={() => catalog.setConfirmDeleteId(null)}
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
                                onClick={() => void catalog.handleToggleActive(product)}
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
                                onClick={() => void catalog.handleToggleShowInSales(product)}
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
                                onClick={() => catalog.openDuplicateProductModal(product)}
                                aria-label={`Duplicar ${product.name}`}
                                title="Duplicar produto"
                                className="min-h-[38px] px-2.5 py-1.5 inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors"
                              >
                                <Copy className="w-3.5 h-3.5" />
                                Duplicar
                              </button>
                              <button
                                type="button"
                                onClick={() => catalog.openEditProductModal(product)}
                                aria-label={`Editar ${product.name}`}
                                title="Editar produto"
                                className="min-h-[38px] px-2.5 py-1.5 inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                                Editar
                              </button>
                              <button
                                type="button"
                                onClick={() => catalog.setConfirmDeleteId(product.id)}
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
      ) : (
        <>
          {catalog.purchaseSuccessMessage && (
            <div className="p-3 text-sm text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-lg flex items-center justify-between gap-2">
              <span>{catalog.purchaseSuccessMessage}</span>
              <button
                type="button"
                onClick={() => catalog.setPurchaseSuccessMessage(null)}
                aria-label="Fechar confirmação"
                className="text-emerald-700 hover:text-emerald-900 p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {catalog.ingActionError && (
            <div className="p-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg flex items-center justify-between gap-2">
              <span>{catalog.ingActionError}</span>
              <button
                type="button"
                onClick={() => catalog.setIngActionError(null)}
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
                value={catalog.ingSearch}
                onChange={(e) => catalog.setIngSearch(e.target.value)}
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
            ) : catalog.filteredIngredients.length === 0 ? (
              <div className="py-14 px-6 text-center space-y-3">
                <p className="text-base font-medium text-slate-900">
                  {ingredients.length === 0 ? 'Nenhum ingrediente cadastrado' : 'Nenhum ingrediente encontrado'}
                </p>
                <p className="text-sm text-slate-500 max-w-md mx-auto">
                  {ingredients.length === 0
                    ? 'Cadastre seus insumos com medida de embalagem e preço pago para montar receitas e calcular o custo real dos produtos.'
                    : 'Tente limpar a busca para visualizar todos os ingredientes.'}
                </p>
                {ingredients.length === 0 && canEdit && (
                  <button
                    type="button"
                    onClick={catalog.openCreateIngredientModal}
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
                  {catalog.filteredIngredients.map((ing) => {
                    const usedCount = catalog.recipeCountByIngredientId.get(ing.id)?.size ?? 0;
                    const histCount = catalog.historyByIngredientId.get(ing.id)?.length ?? 0;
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

                        {catalog.confirmDeleteIngId === ing.id ? (
                          <div className="flex items-center gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => void catalog.handleDeleteIngredient(ing.id)}
                              className="flex-1 min-h-[44px] px-3 py-2 text-xs font-medium text-white bg-red-700 rounded-lg"
                            >
                              Confirmar Exclusão
                            </button>
                            <button
                              type="button"
                              onClick={() => catalog.setConfirmDeleteIngId(null)}
                              className="min-h-[44px] px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg"
                            >
                              Cancelar
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center justify-between gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => catalog.openHistoryModal(ing)}
                              className="min-h-[44px] px-3 inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg"
                            >
                              <History className="w-3.5 h-3.5" />
                              Histórico ({histCount})
                            </button>

                            {canEdit && (
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => catalog.openEditIngredientModal(ing)}
                                  className="min-h-[44px] px-3 inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                  Editar
                                </button>
                                <button
                                  type="button"
                                  onClick={() => catalog.setConfirmDeleteIngId(ing.id)}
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
                      {catalog.filteredIngredients.map((ing) => {
                        const usedCount = catalog.recipeCountByIngredientId.get(ing.id)?.size ?? 0;
                        const histCount = catalog.historyByIngredientId.get(ing.id)?.length ?? 0;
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
                              {catalog.confirmDeleteIngId === ing.id ? (
                                <div className="inline-flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => void catalog.handleDeleteIngredient(ing.id)}
                                    className="text-xs font-medium text-red-700 hover:underline"
                                  >
                                    Confirmar
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => catalog.setConfirmDeleteIngId(null)}
                                    className="text-xs text-slate-500 hover:text-slate-800"
                                  >
                                    Cancelar
                                  </button>
                                </div>
                              ) : (
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => catalog.openHistoryModal(ing)}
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
                                        onClick={() => catalog.openEditIngredientModal(ing)}
                                        aria-label={`Editar ${ing.name}`}
                                        className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-100"
                                      >
                                        <Pencil className="w-4 h-4" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => catalog.setConfirmDeleteIngId(ing.id)}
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
      )}

      <ProductFormModal
        open={catalog.modalOpen}
        onClose={() => catalog.setModalOpen(false)}
        editingProduct={catalog.editingProduct}
        duplicatingProduct={catalog.duplicatingProduct}
        convertingFromKit={catalog.convertingFromKit}
        canEdit={canEdit}
        form={catalog.form}
        setForm={catalog.setForm}
        recipeRows={catalog.recipeRows}
        setRecipeRows={catalog.setRecipeRows}
        submitting={catalog.submitting}
        formError={catalog.formError}
        recipeActionError={catalog.recipeActionError}
        setRecipeActionError={catalog.setRecipeActionError}
        showInlineIngForm={catalog.showInlineIngForm}
        setShowInlineIngForm={catalog.setShowInlineIngForm}
        inlineIngForm={catalog.inlineIngForm}
        setInlineIngForm={catalog.setInlineIngForm}
        inlineIngError={catalog.inlineIngError}
        setInlineIngError={catalog.setInlineIngError}
        savingInlineIng={catalog.savingInlineIng}
        ingredients={ingredients}
        ingredientsById={catalog.ingredientsById}
        customUnits={customUnits}
        productUnitOptions={catalog.productUnitOptions}
        measureUnitOptions={catalog.measureUnitOptions}
        categoryOptions={catalog.categoryOptions}
        liveRecipeSummary={catalog.liveRecipeSummary}
        sellingPriceCentsDraft={catalog.sellingPriceCentsDraft}
        effectiveDraftCostCents={catalog.effectiveDraftCostCents}
        onCreateCategory={onCreateCategory}
        onCreateCustomUnit={onCreateCustomUnit}
        onAddRecipeRow={() => catalog.addRecipeRow()}
        onRemoveRecipeRow={catalog.removeRecipeRow}
        onChangeRecipeIngredient={catalog.handleChangeRecipeIngredient}
        onConcludeRecipe={catalog.handleConcludeRecipe}
        onSaveInlineIngredient={catalog.handleSaveInlineIngredient}
        onConvertToKit={catalog.switchProductModalToKit}
        onSubmit={catalog.handleProductSubmit}
      />

      <IngredientFormModal
        open={catalog.ingModalOpen}
        onClose={() => catalog.setIngModalOpen(false)}
        editingIngredient={catalog.editingIngredient}
        ingForm={catalog.ingForm}
        setIngForm={catalog.setIngForm}
        forceLogHistory={catalog.forceLogHistory}
        setForceLogHistory={catalog.setForceLogHistory}
        ingSubmitting={catalog.ingSubmitting}
        ingFormError={catalog.ingFormError}
        measureUnitOptions={catalog.measureUnitOptions}
        ingPreviewQty={catalog.ingPreviewQty}
        ingPreviewPrice={catalog.ingPreviewPrice}
        onCreateCustomUnit={onCreateCustomUnit}
        onSubmit={catalog.handleIngredientSubmit}
      />

      <IngredientHistoryModal
        historyIngredient={catalog.historyIngredient}
        historyEntries={catalog.historyEntries}
        customUnits={customUnits}
        loadingPriceHistory={loadingPriceHistory}
        canEdit={canEdit}
        selectedHistoryEntryId={catalog.selectedHistoryEntryId}
        setSelectedHistoryEntryId={catalog.setSelectedHistoryEntryId}
        quickHistoryFormOpen={catalog.quickHistoryFormOpen}
        setQuickHistoryFormOpen={catalog.setQuickHistoryFormOpen}
        quickHistoryPriceText={catalog.quickHistoryPriceText}
        setQuickHistoryPriceText={catalog.setQuickHistoryPriceText}
        quickHistoryQtyText={catalog.quickHistoryQtyText}
        setQuickHistoryQtyText={catalog.setQuickHistoryQtyText}
        quickHistoryDate={catalog.quickHistoryDate}
        setQuickHistoryDate={catalog.setQuickHistoryDate}
        quickHistoryNotes={catalog.quickHistoryNotes}
        setQuickHistoryNotes={catalog.setQuickHistoryNotes}
        quickHistoryError={catalog.quickHistoryError}
        setQuickHistoryError={catalog.setQuickHistoryError}
        savingQuickHistory={catalog.savingQuickHistory}
        onClose={() => catalog.setHistoryIngredientId(null)}
        onSaveQuickHistory={catalog.handleSaveQuickHistory}
      />

      <IngredientPurchaseModal
        open={catalog.purchaseModalOpen}
        onClose={() => catalog.setPurchaseModalOpen(false)}
        ingredients={ingredients}
        customUnits={customUnits}
        recipeItems={recipeItems}
        onCreateCustomUnit={onCreateCustomUnit}
        onCreateIngredient={onCreateIngredient}
        onRegisterPurchase={onRegisterIngredientsPurchase}
        onPurchaseCompleted={(summaryMessage) => {
          catalog.setPurchaseSuccessMessage(summaryMessage);
        }}
      />

      <KitModal
        open={catalog.kitModalOpen}
        onClose={() => {
          catalog.setKitModalOpen(false);
          catalog.setDuplicatingKit(null);
        }}
        products={products}
        categories={categories}
        customUnits={customUnits}
        ingredients={ingredients}
        recipeItems={recipeItems}
        kitItems={kitItems}
        editingKit={catalog.editingKit}
        duplicateFromKit={catalog.duplicatingKit}
        onCreateCategory={onCreateCategory}
        onCreateCustomUnit={onCreateCustomUnit}
        onCreateIngredient={onCreateIngredient}
        onConvertToProduct={catalog.handleStartConvertKitToProduct}
        onSaveKit={onSaveProductWithKit}
      />
    </div>
  );
}
