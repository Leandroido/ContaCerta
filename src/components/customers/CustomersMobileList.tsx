/**
 * Lista móvel em cartões da carteira de Clientes.
 */
import { FileSpreadsheet, Pencil, Receipt, Trash2, Wallet } from 'lucide-react';
import { CustomerStatusBadge } from '@/src/components/customers/CustomerStatusBadge';
import { CustomerWhatsAppAction } from '@/src/components/customers/CustomerWhatsAppAction';
import type { CustomersListSectionProps } from '@/src/types/customersPage';
import { formatBRL, formatDateBR } from '@/src/utils/ledger';

/** Renderiza os clientes em cartões responsivos para dispositivos móveis. */
export function CustomersMobileList({
  filteredBalances, canEdit, workspaceName, workspacePixKey,
  confirmDeleteId, setConfirmDeleteId, sharingCustomerId,
  onSafeDelete, onEditCustomer, onNewSale, onRecordPayment, onOpenReport, onShareWhatsApp,
}: CustomersListSectionProps) {
  return (
    <div className="md:hidden divide-y divide-slate-100">
      {filteredBalances.map((item) => {
        const c = item.customer;
        return (
          <div key={c.id} className="p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-semibold text-slate-900 truncate">{c.name}</p>
                {(c.phone || c.document || c.lastContactDate) && (
                  <p className="text-xs text-slate-500 truncate mt-0.5">
                    {[
                      c.phone,
                      c.document,
                      c.lastContactDate ? `Cobrado em ${formatDateBR(c.lastContactDate)}` : null,
                    ].filter(Boolean).join(' · ')}
                  </p>
                )}
              </div>
              <div className="shrink-0"><CustomerStatusBadge item={item} /></div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1 text-xs">
              <div>
                <span className="block text-slate-500">A Receber</span>
                <span className={`font-mono tabular-nums font-semibold ${item.balanceDueCents > 0 ? 'text-slate-900' : 'text-slate-500'}`}>
                  {formatBRL(Math.max(0, item.balanceDueCents))}
                </span>
              </div>
              <div className="text-right">
                <span className="block text-slate-500">Em Atraso</span>
                <span className={`font-mono tabular-nums font-semibold ${item.overdueCents > 0 ? 'text-red-700' : 'text-slate-500'}`}>
                  {formatBRL(item.overdueCents)}
                </span>
              </div>
            </div>

            {confirmDeleteId === c.id ? (
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => void onSafeDelete(c.id)}
                  className="flex-1 min-h-[44px] px-3 py-2 text-xs font-medium text-white bg-red-700 rounded-lg"
                >
                  Confirmar Exclusão
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(null)}
                  className="min-h-[44px] px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg"
                >
                  Cancelar
                </button>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {canEdit && onNewSale && (
                  <button
                    type="button"
                    onClick={() => onNewSale(c.id)}
                    aria-label={`Nova venda para ${c.name}`}
                    className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
                  >
                    <Receipt className="w-3.5 h-3.5 shrink-0" />
                    Venda
                  </button>
                )}
                {canEdit && item.balanceDueCents > 0 && (
                  <button
                    type="button"
                    onClick={() => onRecordPayment(c.id)}
                    className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg"
                  >
                    <Wallet className="w-3.5 h-3.5" />
                    Abater
                  </button>
                )}
                <CustomerWhatsAppAction
                  item={item}
                  workspaceName={workspaceName}
                  workspacePixKey={workspacePixKey}
                  sharingCustomerId={sharingCustomerId}
                  onShareWhatsApp={onShareWhatsApp}
                  variant="mobile"
                />
                <button
                  type="button"
                  onClick={() => onOpenReport(c.id)}
                  className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  Relatório
                </button>
                {canEdit && (
                  <>
                    <button
                      type="button"
                      onClick={() => onEditCustomer(c)}
                      aria-label={`Editar ${c.name}`}
                      className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-slate-600 bg-white border border-slate-200 rounded-lg"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(c.id)}
                      disabled={item.openSalesCount > 0}
                      aria-label={`Excluir ${c.name}`}
                      className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-slate-600 bg-white border border-slate-200 rounded-lg disabled:opacity-30 disabled:pointer-events-none"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
