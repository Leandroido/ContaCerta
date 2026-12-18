import { Plus, X } from 'lucide-react';
import { ProductCard } from '@/src/components/products/ProductCard';
import { ProductsFilterBar } from '@/src/components/products/ProductsFilterBar';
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

/** Aba de grade de Produtos e Kits da página de Produtos, com filtros, custos, margens e ações. */
export function ProductsGridTab({
  loading, canEdit, totalProductsCount, filteredProducts,
  search, setSearch, categoryFilter, setCategoryFilter, categoryOptions,
  statusFilter, setStatusFilter, actionError, setActionError,
  confirmDeleteId, setConfirmDeleteId, recipeItemsByProductId, kitItemsByKitId,
  productsById, ingredientsById, onOpenCreateProduct, onOpenDuplicateProduct,
  onOpenEditProduct, onToggleActive, onToggleShowInSales, onDeleteProduct,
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

      <ProductsFilterBar
        search={search}
        setSearch={setSearch}
        categoryFilter={categoryFilter}
        setCategoryFilter={setCategoryFilter}
        categoryOptions={categoryOptions}
        statusFilter={statusFilter}
        setStatusFilter={setStatusFilter}
      />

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
          {filteredProducts.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              canEdit={canEdit}
              isConfirmingDelete={confirmDeleteId === product.id}
              setConfirmDeleteId={setConfirmDeleteId}
              productRecipes={recipeItemsByProductId.get(product.id) ?? []}
              productKitLines={kitItemsByKitId.get(product.id) ?? []}
              productsById={productsById}
              ingredientsById={ingredientsById}
              onOpenDuplicateProduct={onOpenDuplicateProduct}
              onOpenEditProduct={onOpenEditProduct}
              onToggleActive={onToggleActive}
              onToggleShowInSales={onToggleShowInSales}
              onDeleteProduct={onDeleteProduct}
            />
          ))}
        </div>
      )}
    </>
  );
}
