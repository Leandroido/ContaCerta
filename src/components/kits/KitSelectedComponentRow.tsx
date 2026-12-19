import React from 'react';
import { Trash2 } from 'lucide-react';
import type { KitDraftRow } from '@/src/hooks/useKitModalForm';
import { formatBRL, parsePositiveQuantity } from '@/src/utils/ledger';
import type { Product } from '@/src/types/ledger';

interface KitSelectedComponentRowProps {
  row: KitDraftRow;
  componentProduct?: Product;
  onQuantityChange: (rowKey: string, quantityText: string) => void;
  onRemove: (rowKey: string) => void;
}

/**
 * Linha de componente já selecionado no kit com ajuste de quantidade, subtotal de custo e remoção.
 */
export function KitSelectedComponentRow({
  row,
  componentProduct,
  onQuantityChange,
  onRemove,
}: KitSelectedComponentRowProps) {
  const qty = parsePositiveQuantity(row.quantityText) ?? 0;
  const subtotalCostCents =
    componentProduct && componentProduct.costPriceCents !== undefined
      ? Math.round(qty * componentProduct.costPriceCents)
      : null;

  return (
    <div className="p-3 grid grid-cols-12 gap-2.5 items-center">
      <div className="col-span-12 sm:col-span-5 min-w-0">
        <p className="text-sm font-medium text-slate-900 truncate">
          {componentProduct?.isKit
            ? `[Kit] ${componentProduct.name}`
            : componentProduct?.name ?? 'Produto não encontrado'}
        </p>
        <p className="text-xs text-slate-500 font-mono tabular-nums">
          {componentProduct
            ? componentProduct.costPriceCents !== undefined
              ? `Custo ${formatBRL(componentProduct.costPriceCents)} / ${componentProduct.unit}`
              : `Sem custo (${componentProduct.unit})`
            : 'Indisponível'}
          {componentProduct ? ` · Venda ${formatBRL(componentProduct.unitPriceCents)}` : ''}
        </p>
      </div>

      <div className="col-span-5 sm:col-span-3">
        <label className="block text-[11px] text-slate-500 mb-1">
          Qtd. ({componentProduct?.unit ?? 'un'})
        </label>
        <input
          type="text"
          inputMode="decimal"
          value={row.quantityText}
          onChange={(e) => onQuantityChange(row.key, e.target.value)}
          className="w-full px-2.5 py-2 sm:py-1.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
        />
      </div>

      <div className="col-span-5 sm:col-span-3 text-right">
        <span className="block text-[11px] text-slate-500 mb-1">Subtotal custo</span>
        <span className="text-sm font-mono tabular-nums font-medium text-slate-900">
          {subtotalCostCents !== null ? formatBRL(subtotalCostCents) : '—'}
        </span>
      </div>

      <div className="col-span-2 sm:col-span-1 flex justify-end">
        <button
          type="button"
          onClick={() => onRemove(row.key)}
          aria-label={`Remover ${componentProduct?.name ?? 'produto'} do kit`}
          className="min-h-[44px] min-w-[40px] sm:min-h-[36px] sm:min-w-[36px] flex items-center justify-center text-slate-400 hover:text-red-700 rounded-lg"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
