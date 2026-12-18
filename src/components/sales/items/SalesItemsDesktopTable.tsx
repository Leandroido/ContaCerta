import { AlertCircle, Pencil, Trash2 } from 'lucide-react';
import { formatBRL, formatDateBR } from '@/src/utils/ledger';
import type { CustomerBalanceSummary, SaleItem } from '@/src/types/ledger';

interface SalesItemsDesktopTableProps {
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
 * Tabela desktop dos itens vendidos exibida a partir do breakpoint `md`.
 */
export function SalesItemsDesktopTable({
  filteredItems,
  customerMap,
  todayIso,
  canEdit,
  confirmDeleteSaleId,
  setConfirmDeleteSaleId,
  onSelectCustomer,
  onEditSale,
  onDeleteSale,
}: SalesItemsDesktopTableProps) {
  return (
    <div className="hidden md:block overflow-x-auto">
      <table className="w-full text-left border-collapse">
        <thead>
          <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
            <th className="py-2.5 px-4">Data</th>
            <th className="py-2.5 px-4">Cliente</th>
            <th className="py-2.5 px-4">Produto Vendido</th>
            <th className="py-2.5 px-4 text-right">Qtd</th>
            <th className="py-2.5 px-4 text-right">Unitário</th>
            <th className="py-2.5 px-4 text-right">Subtotal</th>
            <th className="py-2.5 px-4">Vencimento</th>
            {canEdit && <th className="py-2.5 px-4 text-right">Ações</th>}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 text-sm">
          {filteredItems.map((item) => {
            const custSummary = customerMap.get(item.customerId);
            const isPastDue = item.dueDate < todayIso && (custSummary?.balanceDueCents ?? 0) > 0;
            const confirmKey = `item-${item.id}`;
            return (
              <tr key={item.id} className="hover:bg-slate-50 transition-colors">
                <td className="py-2.5 px-4 font-mono text-xs text-slate-500 whitespace-nowrap">{formatDateBR(item.saleDate)}</td>
                <td className="py-2.5 px-4">
                  <button
                    type="button"
                    onClick={() => onSelectCustomer(item.customerId)}
                    className="font-medium text-slate-900 hover:underline text-left"
                  >
                    {custSummary?.customer.name ?? 'Cliente'}
                  </button>
                </td>
                <td className="py-2.5 px-4 text-slate-800">{item.productNameSnapshot}</td>
                <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                  {item.quantity} {item.unitSnapshot}
                </td>
                <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-600">{formatBRL(item.unitPriceCents)}</td>
                <td className="py-2.5 px-4 text-right font-mono tabular-nums font-medium text-slate-900">{formatBRL(item.subtotalCents)}</td>
                <td className="py-2.5 px-4 font-mono text-xs whitespace-nowrap">
                  <span className={isPastDue ? 'text-red-700 font-medium inline-flex items-center gap-1' : 'text-slate-500'}>
                    {isPastDue && <AlertCircle className="w-3.5 h-3.5 shrink-0" />}
                    {formatDateBR(item.dueDate)}
                  </span>
                </td>
                {canEdit && (
                  <td className="py-2.5 px-4 text-right whitespace-nowrap">
                    {confirmDeleteSaleId === confirmKey ? (
                      <div className="inline-flex items-center gap-2">
                        <button type="button" onClick={() => void onDeleteSale(item.saleId)} className="text-xs font-medium text-red-700 hover:underline">
                          Excluir venda
                        </button>
                        <button type="button" onClick={() => setConfirmDeleteSaleId(null)} className="text-xs text-slate-500 hover:text-slate-800">
                          Voltar
                        </button>
                      </div>
                    ) : (
                      <div className="inline-flex items-center gap-1">
                        <button type="button" onClick={() => onEditSale(item.saleId)} title="Editar venda" aria-label="Editar venda" className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md">
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button type="button" onClick={() => setConfirmDeleteSaleId(confirmKey)} title="Excluir venda inteira" aria-label="Excluir venda" className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-md">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
