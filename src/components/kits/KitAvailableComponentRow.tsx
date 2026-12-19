import React from 'react';
import { Plus } from 'lucide-react';
import { formatBRL } from '@/src/utils/ledger';
import type { Product } from '@/src/types/ledger';

interface KitAvailableComponentRowProps {
  product: Product;
  alreadyAdded: boolean;
  wouldCycle: boolean;
  onAdd: (productId: string) => void;
}

/**
 * Linha de produto ou kit disponível na busca para inserção na composição do kit.
 */
export function KitAvailableComponentRow({
  product,
  alreadyAdded,
  wouldCycle,
  onAdd,
}: KitAvailableComponentRowProps) {
  const disabled = alreadyAdded || wouldCycle;

  return (
    <div className="px-3 py-2 flex items-center justify-between gap-3 text-sm bg-white hover:bg-slate-50">
      <div className="min-w-0">
        <p className="font-medium text-slate-900 truncate">
          {product.isKit ? `[Kit] ${product.name}` : product.name}
        </p>
        <p className="text-xs text-slate-500 truncate font-mono tabular-nums">
          {[
            product.category,
            product.unit,
            product.costPriceCents !== undefined
              ? `Custo ${formatBRL(product.costPriceCents)}`
              : 'Sem custo',
            !product.active ? 'Inativo' : null,
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
      </div>
      <div className="flex items-center gap-3 shrink-0">
        <span className="text-xs font-mono tabular-nums font-medium text-slate-700">
          {formatBRL(product.unitPriceCents)}
        </span>
        <button
          type="button"
          disabled={disabled}
          onClick={() => onAdd(product.id)}
          className={`min-h-[36px] px-2.5 inline-flex items-center gap-1 text-xs font-medium rounded-lg whitespace-nowrap transition-colors ${
            disabled
              ? 'bg-slate-100 text-slate-400 cursor-default'
              : 'bg-slate-900 text-white hover:bg-slate-800'
          }`}
        >
          <Plus className="w-3.5 h-3.5" />
          {alreadyAdded ? 'No kit' : wouldCycle ? 'Ciclo' : 'Adicionar'}
        </button>
      </div>
    </div>
  );
}
