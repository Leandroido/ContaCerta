import { Pencil } from 'lucide-react';
import { formatBRL, formatDateBR } from '@/src/utils/ledger';
import type { CustomerStatement } from '@/src/types/ledger';

interface DebtReportSalesCardsProps {
  receivableSales: CustomerStatement['sales'];
  canEdit: boolean;
  onEditSale: (saleId: string) => void;
}

/**
 * Exibição em cartões das vendas a receber para telas móveis.
 */
export function DebtReportSalesCards({
  receivableSales,
  canEdit,
  onEditSale,
}: DebtReportSalesCardsProps) {
  return (
    <div className="md:hidden print:hidden divide-y divide-slate-200 border border-slate-200 rounded-lg">
      {receivableSales.map((sale) => (
        <div key={sale.id} className="p-3.5 space-y-2.5 text-sm">
          <div className="flex items-start justify-between gap-3">
            <div className="text-xs text-slate-500 font-mono">
              <span>{formatDateBR(sale.saleDate)}</span>
              <span> · Venc. {formatDateBR(sale.dueDate)}</span>
            </div>
            <div className="text-right shrink-0">
              <span className="font-mono tabular-nums font-semibold text-slate-900 block">
                {formatBRL(sale.unpaidPortionCents)}
              </span>
              {sale.unpaidPortionCents < sale.totalCents && (
                <span className="block text-[11px] font-mono text-slate-500">
                  Saldo de {formatBRL(sale.totalCents)}
                </span>
              )}
            </div>
          </div>

          {sale.items.length > 0 && (
            <div className="space-y-1 pt-1 border-t border-slate-100">
              {sale.items.map((item) => (
                <div key={item.id} className="flex items-start justify-between gap-2 text-xs text-slate-700">
                  <span className="min-w-0">
                    {item.quantity} {item.unitSnapshot} × {item.productNameSnapshot}{' '}
                    <span className="text-slate-400 font-mono">({formatBRL(item.unitPriceCents)})</span>
                  </span>
                  <span className="font-mono tabular-nums text-slate-900 shrink-0">
                    {formatBRL(item.subtotalCents)}
                  </span>
                </div>
              ))}
            </div>
          )}

          {(sale.discountCents ?? 0) > 0 && (
            <div className="flex items-center justify-between text-xs text-emerald-700 pt-1">
              <span>Desconto aplicado</span>
              <span className="font-mono tabular-nums">-{formatBRL(sale.discountCents!)}</span>
            </div>
          )}

          {sale.notes && <p className="text-xs text-slate-500">{sale.notes}</p>}

          {canEdit && (
            <div className="pt-2 border-t border-slate-100 flex justify-end print:hidden">
              <button
                type="button"
                onClick={() => onEditSale(sale.id)}
                className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors"
              >
                <Pencil className="w-3.5 h-3.5" />
                Editar venda
              </button>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
