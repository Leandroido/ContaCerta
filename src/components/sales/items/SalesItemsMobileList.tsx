import { AlertCircle, Pencil, Trash2 } from 'lucide-react';
import { formatBRL, formatDateBR } from '@/src/utils/ledger';
import type { CustomerBalanceSummary, SaleItem } from '@/src/types/ledger';

interface SalesItemsMobileListProps {
  filteredItems: SaleItem[];
  customerMap: Map<string, CustomerBalanceSummary>;
  todayIso: string;
  canEdit: boolean;
  confirmDeleteSaleId: string | null;
  setConfirmDeleteSaleId: (id: string | null) => void;
  onSelectCustomer: (customerId: string) => void;
  onEditSale: (saleId: string) => void;
  onDeleteSale: (saleId: string) => Promise<void>;
}

/**
 * Lista responsiva em cartões dos itens vendidos para telas menores que `md`.
 */
export function SalesItemsMobileList({
  filteredItems,
  customerMap,
  todayIso,
  canEdit,
  confirmDeleteSaleId,
  setConfirmDeleteSaleId,
  onSelectCustomer,
  onEditSale,
  onDeleteSale,
}: SalesItemsMobileListProps) {
  return (
    <div className="md:hidden divide-y divide-slate-100">
      {filteredItems.map((item) => {
        const custSummary = customerMap.get(item.customerId);
        const isPastDue = item.dueDate < todayIso && (custSummary?.balanceDueCents ?? 0) > 0;
        const confirmKey = `item-${item.id}`;
        return (
          <div key={item.id} className="p-4 space-y-2.5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-semibold text-slate-900 truncate">{item.productNameSnapshot}</p>
                <button
                  type="button"
                  onClick={() => onSelectCustomer(item.customerId)}
                  className="text-xs font-medium text-slate-700 hover:underline text-left mt-0.5 truncate max-w-full block"
                >
                  {custSummary?.customer.name ?? 'Cliente'}
                </button>
              </div>
              <div className="text-right shrink-0">
                <span className="text-base font-mono tabular-nums font-semibold text-slate-900">
                  {formatBRL(item.subtotalCents)}
                </span>
                <span className="block text-[11px] font-mono tabular-nums text-slate-500">
                  {item.quantity} {item.unitSnapshot} × {formatBRL(item.unitPriceCents)}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
              <span>Venda: {formatDateBR(item.saleDate)}</span>
              <span className={isPastDue ? 'text-red-700 font-medium inline-flex items-center gap-1' : ''}>
                {isPastDue && <AlertCircle className="w-3.5 h-3.5 shrink-0" />}
                Venc.: {formatDateBR(item.dueDate)}
              </span>
            </div>

            {canEdit && (confirmDeleteSaleId === confirmKey ? (
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => void onDeleteSale(item.saleId)}
                  className="flex-1 min-h-[44px] px-3 py-2 text-xs font-medium text-white bg-red-700 rounded-lg"
                >
                  Confirmar Exclusão da Venda
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDeleteSaleId(null)}
                  className="min-h-[44px] px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg"
                >
                  Voltar
                </button>
              </div>
            ) : (
              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => onEditSale(item.saleId)}
                  className="min-h-[44px] px-3 inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  Editar venda
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDeleteSaleId(confirmKey)}
                  aria-label="Excluir venda"
                  className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-slate-600 bg-white border border-slate-200 rounded-lg"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        );
      })}
    </div>
  );
}
