import { Package } from 'lucide-react';

interface KitModalFooterProps {
  canConvertToProduct: boolean;
  onConvertToProduct: () => void;
  submitting: boolean;
  isConvertingProduct: boolean;
  isEditingKit: boolean;
}

/**
 * Rodapé do modal de kit com ação opcional de conversão em produto e botão de envio.
 */
export function KitModalFooter({
  canConvertToProduct,
  onConvertToProduct,
  submitting,
  isConvertingProduct,
  isEditingKit,
}: KitModalFooterProps) {
  const submitLabel = submitting
    ? 'Salvando...'
    : isConvertingProduct
      ? 'Converter e Salvar Kit'
      : isEditingKit
        ? 'Salvar Alterações do Kit'
        : 'Salvar Kit';

  return (
    <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2 sm:gap-3 pt-2">
      <div>
        {canConvertToProduct && (
          <button
            type="button"
            onClick={onConvertToProduct}
            className="w-full sm:w-auto min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
          >
            <Package className="w-3.5 h-3.5" />
            Converter em Produto
          </button>
        )}
      </div>

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2 sm:gap-3">
        <button
          type="submit"
          disabled={submitting}
          className="min-h-[44px] sm:min-h-0 px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors disabled:opacity-60"
        >
          {submitLabel}
        </button>
      </div>
    </div>
  );
}
