import React from 'react';
import { Plus, Search, Trash2 } from 'lucide-react';
import type { KitDraftRow } from '@/src/hooks/useKitModalForm';
import { formatBRL, parsePositiveQuantity, wouldCreateKitCycle } from '@/src/utils/ledger';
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
          {availableProducts.map((p) => {
            const alreadyAdded = selectedProductIds.has(p.id);
            const wouldCycle =
              Boolean(editingKit && p.isKit && wouldCreateKitCycle(editingKit.id, p.id, kitItems));
            const disabled = alreadyAdded || wouldCycle;

            return (
              <div
                key={p.id}
                className="px-3 py-2 flex items-center justify-between gap-3 text-sm bg-white hover:bg-slate-50"
              >
                <div className="min-w-0">
                  <p className="font-medium text-slate-900 truncate">
                    {p.isKit ? `[Kit] ${p.name}` : p.name}
                  </p>
                  <p className="text-xs text-slate-500 truncate font-mono tabular-nums">
                    {[
                      p.category,
                      p.unit,
                      p.costPriceCents !== undefined ? `Custo ${formatBRL(p.costPriceCents)}` : 'Sem custo',
                      !p.active ? 'Inativo' : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-xs font-mono tabular-nums font-medium text-slate-700">
                    {formatBRL(p.unitPriceCents)}
                  </span>
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => onAddComponentProduct(p.id)}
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
          })}
        </div>
      )}

      {rows.length > 0 && (
        <div className="border border-slate-200 rounded-lg divide-y divide-slate-200">
          {rows.map((row) => {
            const comp = productsById.get(row.componentProductId);
            const qty = parsePositiveQuantity(row.quantityText) ?? 0;
            const subtotalCostCents =
              comp && comp.costPriceCents !== undefined ? Math.round(qty * comp.costPriceCents) : null;

            return (
              <div key={row.key} className="p-3 grid grid-cols-12 gap-2.5 items-center">
                <div className="col-span-12 sm:col-span-5 min-w-0">
                  <p className="text-sm font-medium text-slate-900 truncate">
                    {comp?.isKit ? `[Kit] ${comp.name}` : comp?.name ?? 'Produto não encontrado'}
                  </p>
                  <p className="text-xs text-slate-500 font-mono tabular-nums">
                    {comp
                      ? comp.costPriceCents !== undefined
                        ? `Custo ${formatBRL(comp.costPriceCents)} / ${comp.unit}`
                        : `Sem custo (${comp.unit})`
                      : 'Indisponível'}
                    {comp ? ` · Venda ${formatBRL(comp.unitPriceCents)}` : ''}
                  </p>
                </div>

                <div className="col-span-5 sm:col-span-3">
                  <label className="block text-[11px] text-slate-500 mb-1">Qtd. ({comp?.unit ?? 'un'})</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={row.quantityText}
                    onChange={(e) =>
                      setRows((prev) =>
                        prev.map((r) => (r.key === row.key ? { ...r, quantityText: e.target.value } : r))
                      )
                    }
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
                    onClick={() => onRemoveRow(row.key)}
                    aria-label={`Remover ${comp?.name ?? 'produto'} do kit`}
                    className="min-h-[44px] min-w-[40px] sm:min-h-[36px] sm:min-w-[36px] flex items-center justify-center text-slate-400 hover:text-red-700 rounded-lg"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
