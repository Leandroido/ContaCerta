import React from 'react';
import { Search } from 'lucide-react';
import { KitAvailableComponentRow } from '@/src/components/kits/KitAvailableComponentRow';
import { KitSelectedComponentRow } from '@/src/components/kits/KitSelectedComponentRow';
import type { KitDraftRow } from '@/src/hooks/useKitModalForm';
import { wouldCreateKitCycle } from '@/src/utils/ledger';
import type { KitItem, Product } from '@/src/types/ledger';

interface KitComponentsSectionProps {
  products: Product[];
  kitItems: KitItem[];
  editingKit: Product | null;
  productQuery: string;
  setProductQuery: (q: string) => void;
  availableProducts: Product[];
  selectedProductIds: Set<string>;
  rows: KitDraftRow[];
  setRows: React.Dispatch<React.SetStateAction<KitDraftRow[]>>;
  productsById: Map<string, Product>;
  onAddComponentProduct: (productId: string) => void;
  onRemoveRow: (key: string) => void;
}

/**
 * Seção de busca e seleção de produtos/kits componentes dentro do modal de Kit.
 */
export function KitComponentsSection({
  products,
  kitItems,
  editingKit,
  productQuery,
  setProductQuery,
  availableProducts,
  selectedProductIds,
  rows,
  setRows,
  productsById,
  onAddComponentProduct,
  onRemoveRow,
}: KitComponentsSectionProps) {
  function handleQuantityChange(rowKey: string, quantityText: string) {
    setRows((prev) => prev.map((r) => (r.key === rowKey ? { ...r, quantityText } : r)));
  }

  return (
    <div className="border-t border-slate-200 pt-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">Produtos e kits agrupados *</h3>
          <p className="text-xs text-slate-500">
            Selecione produtos individuais ou outros kits para compor este kit (kits em cascata).
          </p>
        </div>
        <span className="text-xs font-mono tabular-nums text-slate-600">
          {rows.length} {rows.length === 1 ? 'item selecionado' : 'itens selecionados'}
        </span>
      </div>

      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={productQuery}
          onChange={(e) => setProductQuery(e.target.value)}
          placeholder="Buscar produto ou kit para adicionar..."
          className="w-full min-h-[42px] sm:min-h-0 pl-9 pr-3 py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
        />
      </div>

      {availableProducts.length === 0 ? (
        <div className="p-3 text-xs text-slate-500 border border-dashed border-slate-300 rounded-lg text-center">
          {products.filter((p) => !editingKit || p.id !== editingKit.id).length === 0
            ? 'Cadastre outros produtos antes de criar um kit.'
            : 'Nenhum produto ou kit encontrado para essa busca.'}
        </div>
      ) : (
        <div className="max-h-44 overflow-y-auto border border-slate-200 rounded-lg divide-y divide-slate-100">
          {availableProducts.map((p) => (
            <KitAvailableComponentRow
              key={p.id}
              product={p}
              alreadyAdded={selectedProductIds.has(p.id)}
              wouldCycle={Boolean(editingKit && p.isKit && wouldCreateKitCycle(editingKit.id, p.id, kitItems))}
              onAdd={onAddComponentProduct}
            />
          ))}
        </div>
      )}

      {rows.length > 0 && (
        <div className="border border-slate-200 rounded-lg divide-y divide-slate-200">
          {rows.map((row) => (
            <KitSelectedComponentRow
              key={row.key}
              row={row}
              componentProduct={productsById.get(row.componentProductId)}
              onQuantityChange={handleQuantityChange}
              onRemove={onRemoveRow}
            />
          ))}
        </div>
      )}
    </div>
  );
}
