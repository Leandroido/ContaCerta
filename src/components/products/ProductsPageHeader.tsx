import { Layers, Plus, ShoppingBag } from 'lucide-react';

interface ProductsPageHeaderProps {
  canEdit: boolean;
  viewTab: 'products' | 'ingredients';
  onChangeViewTab: (tab: 'products' | 'ingredients') => void;
  productsCount: number;
  ingredientsCount: number;
  onOpenPurchaseModal: () => void;
  onOpenCreateIngredient: () => void;
  onOpenCreateKit: () => void;
  onOpenCreateProduct: () => void;
}

/**
 * Cabeçalho fixo com ações contextuais e seletor de abas entre Produtos e Ingredientes.
 */
export function ProductsPageHeader({
  canEdit,
  viewTab,
  onChangeViewTab,
  productsCount,
  ingredientsCount,
  onOpenPurchaseModal,
  onOpenCreateIngredient,
  onOpenCreateKit,
  onOpenCreateProduct,
}: ProductsPageHeaderProps) {
  return (
    <>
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
            {viewTab === 'ingredients' ? (
              <>
                <button
                  type="button"
                  onClick={onOpenPurchaseModal}
                  className="w-full sm:w-auto min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 sm:gap-2 px-2.5 sm:px-4 py-2 text-xs sm:text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors text-center leading-tight sm:whitespace-nowrap shrink-0"
                >
                  <ShoppingBag className="w-4 h-4 shrink-0" />
                  <span>Registrar Compra</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenCreateIngredient}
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
                  onClick={onOpenCreateKit}
                  className="w-full sm:w-auto min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 sm:gap-2 px-2.5 sm:px-4 py-2 text-xs sm:text-sm font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors text-center leading-tight sm:whitespace-nowrap shrink-0"
                >
                  <Layers className="w-4 h-4 shrink-0" />
                  <span>Cadastrar Kit</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenCreateProduct}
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

      <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start w-full sm:w-auto">
        <button
          type="button"
          onClick={() => onChangeViewTab('products')}
          className={`flex-1 sm:flex-none min-h-[40px] sm:min-h-0 px-4 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
            viewTab === 'products' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Produtos ({productsCount})
        </button>
        <button
          type="button"
          onClick={() => onChangeViewTab('ingredients')}
          className={`flex-1 sm:flex-none min-h-[40px] sm:min-h-0 px-4 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
            viewTab === 'ingredients' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Ingredientes ({ingredientsCount})
        </button>
      </div>
    </>
  );
}
