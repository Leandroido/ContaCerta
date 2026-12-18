import { Pencil } from 'lucide-react';
import { formatBRL, formatDateBR } from '@/src/utils/ledger';
import type { CustomerStatement } from '@/src/types/ledger';

interface DebtReportSalesTableProps {
  receivableSales: CustomerStatement['sales'];
  canEdit: boolean;
  onEditSale: (saleId: string) => void;
}

/**
 * Tabela desktop e imprimível das vendas a receber com detalhamento de itens e descontos.
 */
export function DebtReportSalesTable({
  receivableSales,
  canEdit,
  onEditSale,
}: DebtReportSalesTableProps) {
  return (
    <div className="hidden md:block print:block border border-slate-200 rounded-lg overflow-hidden print:overflow-visible">
      <table className="w-full text-left border-collapse">
        <thead>
          <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
            <th className="py-2.5 px-4">Data</th>
            <th className="py-2.5 px-4">Itens da Venda</th>
            <th className="py-2.5 px-4">Vencimento</th>
            <th className="py-2.5 px-4 text-right">A Receber</th>
            {canEdit && <th className="py-2.5 px-4 text-right print:hidden">Ações</th>}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200 text-sm">
          {receivableSales.map((sale) => (
            <tr key={sale.id} className="print:break-inside-avoid">
              <td className="py-2.5 px-4 font-mono text-xs text-slate-600 whitespace-nowrap align-top">
                {formatDateBR(sale.saleDate)}
              </td>
              <td className="py-2.5 px-4 align-top">
                {sale.items.length > 0 ? (
                  <div className="space-y-1">
                    {sale.items.map((item) => (
                      <div key={item.id} className="flex items-baseline justify-between gap-4 text-xs text-slate-800">
                        <span>
                          {item.quantity} {item.unitSnapshot} × {item.productNameSnapshot}{' '}
                          <span className="text-slate-500 font-mono">({formatBRL(item.unitPriceCents)})</span>
                        </span>
                        <span className="font-mono tabular-nums text-slate-700 whitespace-nowrap">
                          {formatBRL(item.subtotalCents)}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <span className="text-xs text-slate-600">
                    {sale.itemCount} {sale.itemCount === 1 ? 'item' : 'itens'}
                  </span>
                )}
                {(sale.discountCents ?? 0) > 0 && (
                  <div className="flex items-baseline justify-between gap-4 text-xs text-emerald-700 mt-1">
                    <span>Desconto aplicado</span>
                    <span className="font-mono tabular-nums whitespace-nowrap">-{formatBRL(sale.discountCents!)}</span>
                  </div>
                )}
                {sale.notes && <div className="text-xs text-slate-500 mt-1">{sale.notes}</div>}
              </td>
              <td className="py-2.5 px-4 font-mono text-xs text-slate-600 whitespace-nowrap align-top">
                {formatDateBR(sale.dueDate)}
              </td>
              <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap align-top">
                <span>{formatBRL(sale.unpaidPortionCents)}</span>
                {sale.unpaidPortionCents < sale.totalCents && (
                  <div className="text-[11px] font-normal text-slate-500 mt-0.5">
                    Saldo de {formatBRL(sale.totalCents)}
                  </div>
                )}
              </td>
              {canEdit && (
                <td className="py-2.5 px-4 text-right align-top print:hidden">
                  <button
                    type="button"
                    onClick={() => onEditSale(sale.id)}
                    title="Editar venda"
                    aria-label={`Editar venda de ${formatDateBR(sale.saleDate)}`}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    Editar
                  </button>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
