/**
 * Flags de visibilidade e rodapé de ações do formulário de produto.
 */
import type React from 'react';
import { Layers } from 'lucide-react';
import type { ProductFormState } from '@/src/hooks/useProductsCatalog';
import type { Product } from '@/src/types/ledger';

interface ProductFormFooterProps {
  form: ProductFormState;
  setForm: React.Dispatch<React.SetStateAction<ProductFormState>>;
  editingProduct: Product | null;
  convertingFromKit: boolean;
  canEdit: boolean;
  submitting: boolean;
  onConvertToKit: (product: Product) => void;
}

/**
 * Controles de ativação do produto, exibição em vendas, conversão em kit e envio.
 */
export function ProductFormFooter({
  form,
  setForm,
  editingProduct,
  convertingFromKit,
  canEdit,
  submitting,
  onConvertToKit,
}: ProductFormFooterProps) {
  return (
    <>
      <div className="space-y-2">
        <label className="min-h-[40px] flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={form.active}
            onChange={(e) => setForm((f) => ({ ...f, active: e.target.checked }))}
            className="w-4 h-4 rounded border-slate-300 text-slate-900 focus:ring-slate-900"
          />
          Produto ativo para vendas
        </label>

        <label className="min-h-[40px] flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={form.showInSales}
            onChange={(e) => setForm((f) => ({ ...f, showInSales: e.target.checked }))}
            className="w-4 h-4 rounded border-slate-300 text-slate-900 focus:ring-slate-900"
          />
          Exibir no campo produto da página Nova Venda
        </label>
      </div>

      <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2 sm:gap-3 pt-2">
        <div>
          {editingProduct && !convertingFromKit && canEdit && (
            <button
              type="button"
              onClick={() => onConvertToKit(editingProduct)}
              className="w-full sm:w-auto min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
            >
              <Layers className="w-3.5 h-3.5" />
              Converter em Kit
            </button>
          )}
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2 sm:gap-3">
          <button
            type="submit"
            disabled={submitting}
            className="min-h-[44px] sm:min-h-0 px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors disabled:opacity-60"
          >
            {submitting
              ? 'Salvando...'
              : convertingFromKit
                ? 'Converter e Salvar Produto'
                : editingProduct
                  ? 'Salvar Alterações'
                  : 'Salvar Produto'}
          </button>
        </div>
      </div>
    </>
  );
}
