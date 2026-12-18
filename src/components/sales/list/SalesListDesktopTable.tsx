import { Ban, Pencil, Trash2 } from 'lucide-react';
import { formatBRL, formatDateBR } from '@/src/utils/ledger';
import type { Sale } from '@/src/types/ledger';

interface SalesListDesktopTableProps {
  canEdit: boolean;
  filteredSales: Sale[];
  confirmDeleteSaleId: string | null;
  setConfirmDeleteSaleId: (id: string | null) => void;
  onEditSale: (saleId: string) => void;
  onCancelSale: (saleId: string) => Promise<void>;
  onDeleteSale: (saleId: string) => Promise<void>;
}

/**
 * Tabela desktop de vendas registradas exibida a partir do breakpoint `md`.
 */
export function SalesListDesktopTable({
  canEdit,
  filteredSales,
  confirmDeleteSaleId,
  setConfirmDeleteSaleId,
  onEditSale,
  onCancelSale,
  onDeleteSale,
}: SalesListDesktopTableProps) {
  return (
    <div className="hidden md:block overflow-x-auto">
      <table className="w-full text-left border-collapse">
        <thead>
          <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
            <th className="py-2.5 px-4">Data</th>
            <th className="py-2.5 px-4">Cliente</th>
            <th className="py-2.5 px-4">Itens / Observação</th>
            <th className="py-2.5 px-4">Vencimento</th>
            <th className="py-2.5 px-4">Status</th>
            <th className="py-2.5 px-4 text-right">Total</th>
            {canEdit && <th className="py-2.5 px-4 text-right">Ações</th>}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 text-sm">
          {filteredSales.map((sale) => (
            <tr key={sale.id} className={`hover:bg-slate-50 transition-colors ${sale.status === 'cancelled' ? 'opacity-50' : ''}`}>
              <td className="py-2.5 px-4 font-mono text-xs text-slate-500 whitespace-nowrap">{formatDateBR(sale.saleDate)}</td>
              <td className="py-2.5 px-4 font-medium text-slate-900">{sale.customerNameSnapshot}</td>
              <td className="py-2.5 px-4 text-slate-600">
                <div>{sale.itemCount} {sale.itemCount === 1 ? 'item' : 'itens'}</div>
                {sale.notes && <div className="text-xs text-slate-400 truncate max-w-xs">{sale.notes}</div>}
              </td>
              <td className="py-2.5 px-4 font-mono text-xs text-slate-500 whitespace-nowrap">{formatDateBR(sale.dueDate)}</td>
              <td className="py-2.5 px-4 text-xs font-medium">
                {sale.status === 'cancelled' ? <span className="text-slate-500">Cancelada</span> : <span className="text-slate-900">Ativa</span>}
              </td>
              <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                <div>{formatBRL(sale.totalCents)}</div>
                {(sale.discountCents ?? 0) > 0 && (
                  <div className="text-[11px] font-normal text-emerald-700">Desc.: -{formatBRL(sale.discountCents!)}</div>
                )}
              </td>
              {canEdit && (
                <td className="py-2.5 px-4 text-right">
                  {confirmDeleteSaleId === sale.id ? (
                    <div className="inline-flex items-center gap-2">
                      <button type="button" onClick={() => void onDeleteSale(sale.id)} className="text-xs font-medium text-red-700 hover:underline">
                        Excluir
                      </button>
                      <button type="button" onClick={() => setConfirmDeleteSaleId(null)} className="text-xs text-slate-500 hover:text-slate-800">
                        Voltar
                      </button>
                    </div>
                  ) : (
                    <div className="inline-flex items-center gap-1">
                      {sale.status !== 'cancelled' && (
                        <>
                          <button type="button" onClick={() => onEditSale(sale.id)} title="Editar venda" aria-label="Editar venda" className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md">
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button type="button" onClick={() => void onCancelSale(sale.id)} title="Cancelar venda (mantém histórico sem cobrar)" aria-label="Cancelar venda" className="p-1.5 text-slate-500 hover:text-amber-700 hover:bg-amber-50 rounded-md">
                            <Ban className="w-4 h-4" />
                          </button>
                        </>
                      )}
                      <button type="button" onClick={() => setConfirmDeleteSaleId(sale.id)} title="Excluir registro de venda" aria-label="Excluir venda" className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-md">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
