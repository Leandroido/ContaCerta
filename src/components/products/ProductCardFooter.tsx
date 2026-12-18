import { Copy, Pencil, Trash2 } from 'lucide-react';
import type { Product } from '@/src/types/ledger';

interface ProductCardFooterProps {
  product: Product;
  canEdit: boolean;
  isConfirmingDelete: boolean;
  setConfirmDeleteId: (id: string | null) => void;
  onToggleActive: (product: Product) => Promise<void>;
  onToggleShowInSales: (product: Product) => Promise<void>;
  onOpenDuplicateProduct: (product: Product) => void;
  onOpenEditProduct: (product: Product) => void;
  onDeleteProduct: (productId: string) => Promise<void>;
}

/**
 * Rodapé do card de produto com status, visibilidade em Nova Venda e ações de edição/exclusão.
 */
export function ProductCardFooter({
  product,
  canEdit,
  isConfirmingDelete,
  setConfirmDeleteId,
  onToggleActive,
  onToggleShowInSales,
  onOpenDuplicateProduct,
  onOpenEditProduct,
  onDeleteProduct,
}: ProductCardFooterProps) {
  return (
    <div className="pt-3 border-t border-slate-100 space-y-2.5">
      {isConfirmingDelete ? (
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
              <span className={`text-xs font-medium ${product.active ? 'text-emerald-700' : 'text-slate-400'}`}>
                {product.active ? 'Ativo' : 'Inativo'}
              </span>
            )}

            {canEdit ? (
              <button
                type="button"
                onClick={() => void onToggleShowInSales(product)}
                className={`min-h-[36px] text-xs font-medium underline-offset-2 hover:underline ${
                  product.showInSales !== false ? 'text-slate-600 hover:text-slate-900' : 'text-amber-700'
                }`}
              >
                {product.showInSales !== false ? 'Exibir em Nova Venda' : 'Oculto em Nova Venda'}
              </button>
            ) : (
              <span className={`text-xs ${product.showInSales !== false ? 'text-slate-500' : 'text-amber-700 font-medium'}`}>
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
  );
}
