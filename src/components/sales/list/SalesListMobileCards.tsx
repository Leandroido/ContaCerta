import { Ban, Pencil, Trash2 } from 'lucide-react';
import { formatBRL, formatDateBR } from '@/src/utils/ledger';
import type { Sale } from '@/src/types/ledger';

interface SalesListMobileCardsProps {
  canEdit: boolean;
  filteredSales: Sale[];
  confirmDeleteSaleId: string | null;
  setConfirmDeleteSaleId: (id: string | null) => void;
  onEditSale: (saleId: string) => void;
  onCancelSale: (saleId: string) => Promise<void>;
  onDeleteSale: (saleId: string) => Promise<void>;
}

/**
 * Lista responsiva em cartões de vendas exibida em telas menores que `md`.
 */
export function SalesListMobileCards({
  canEdit,
  filteredSales,
  confirmDeleteSaleId,
  setConfirmDeleteSaleId,
  onEditSale,
  onCancelSale,
  onDeleteSale,
}: SalesListMobileCardsProps) {
  return (
    <div className="md:hidden divide-y divide-slate-100">
      {filteredSales.map((sale) => (
        <div key={sale.id} className={`p-4 space-y-2.5 ${sale.status === 'cancelled' ? 'opacity-60' : ''}`}>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="font-semibold text-slate-900 truncate">{sale.customerNameSnapshot}</p>
              <p className="text-xs text-slate-500 mt-0.5">
                {sale.itemCount} {sale.itemCount === 1 ? 'item' : 'itens'} ·{' '}
                {sale.status === 'cancelled' ? 'Cancelada' : 'Ativa'}
              </p>
            </div>
            <div className="text-right shrink-0">
              <span className="text-base font-mono tabular-nums font-semibold text-slate-900">
                {formatBRL(sale.totalCents)}
              </span>
              {(sale.discountCents ?? 0) > 0 && (
                <span className="block text-[11px] font-mono tabular-nums text-emerald-700">
                  Desc.: -{formatBRL(sale.discountCents!)}
                </span>
              )}
            </div>
          </div>

          {sale.notes && <p className="text-xs text-slate-500">{sale.notes}</p>}
          <div className="flex items-center justify-between text-xs font-mono text-slate-500">
            <span>Venda: {formatDateBR(sale.saleDate)}</span>
            <span>Venc.: {formatDateBR(sale.dueDate)}</span>
          </div>

          {canEdit && (confirmDeleteSaleId === sale.id ? (
            <div className="flex items-center gap-2 pt-1">
              <button type="button" onClick={() => void onDeleteSale(sale.id)} className="flex-1 min-h-[44px] px-3 py-2 text-xs font-medium text-white bg-red-700 rounded-lg">
                Confirmar Exclusão
              </button>
              <button type="button" onClick={() => setConfirmDeleteSaleId(null)} className="min-h-[44px] px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg">
                Voltar
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-end gap-2 pt-1">
              {sale.status !== 'cancelled' && (
                <>
                  <button type="button" onClick={() => onEditSale(sale.id)} className="min-h-[44px] px-3 inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg">
                    <Pencil className="w-3.5 h-3.5" />
                    Editar
                  </button>
                  <button type="button" onClick={() => void onCancelSale(sale.id)} aria-label="Cancelar venda" className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-amber-700 bg-amber-50 border border-amber-200 rounded-lg">
                    <Ban className="w-4 h-4" />
                  </button>
                </>
              )}
              <button type="button" onClick={() => setConfirmDeleteSaleId(sale.id)} aria-label="Excluir venda" className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-slate-600 bg-white border border-slate-200 rounded-lg">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
