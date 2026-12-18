/**
 * Tabela desktop da carteira de Clientes com colunas de contato, situação e ações.
 */
import { FileSpreadsheet, Pencil, Receipt, Trash2, Wallet } from 'lucide-react';
import { CustomerStatusBadge } from '@/src/components/customers/CustomerStatusBadge';
import { CustomerWhatsAppAction } from '@/src/components/customers/CustomerWhatsAppAction';
import type { CustomersListSectionProps } from '@/src/types/customersPage';
import { formatBRL, formatDateBR } from '@/src/utils/ledger';

/** Renderiza a tabela completa de clientes em telas médias e grandes. */
export function CustomersDesktopTable({
  filteredBalances, canEdit, workspaceName, workspacePixKey,
  confirmDeleteId, setConfirmDeleteId, sharingCustomerId,
  onSafeDelete, onEditCustomer, onNewSale, onRecordPayment, onOpenReport, onShareWhatsApp,
}: CustomersListSectionProps) {
  return (
    <div className="hidden md:block overflow-x-auto">
      <table className="w-full text-left border-collapse">
        <thead>
          <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
            <th className="py-2.5 px-4">Cliente</th>
            <th className="py-2.5 px-4">Contato</th>
            <th className="py-2.5 px-4">Situação</th>
            <th className="py-2.5 px-4 text-right">A Receber</th>
            <th className="py-2.5 px-4 text-right">Em Atraso</th>
            <th className="py-2.5 px-4 text-right">Ações</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 text-sm">
          {filteredBalances.map((item) => {
            const c = item.customer;
            return (
              <tr key={c.id} className="hover:bg-slate-50 transition-colors">
                <td className="py-2.5 px-4">
                  <div className="font-medium text-slate-900">{c.name}</div>
                  {(c.document || c.creditLimitCents > 0 || c.lastContactDate) && (
                    <div className="text-xs text-slate-500 flex flex-wrap items-center gap-2 mt-0.5">
                      {c.document && <span className="font-mono">{c.document}</span>}
                      {c.document && (c.creditLimitCents > 0 || c.lastContactDate) && <span aria-hidden="true">·</span>}
                      {c.creditLimitCents > 0 && (
                        <span className={item.creditLimitExceeded ? 'text-red-700 font-medium' : ''}>
                          Limite: {formatBRL(c.creditLimitCents)}{item.creditLimitExceeded ? ' (excedido)' : ''}
                        </span>
                      )}
                      {c.creditLimitCents > 0 && c.lastContactDate && <span aria-hidden="true">·</span>}
                      {c.lastContactDate && (
                        <span className="text-emerald-700 font-medium">Cobrado em {formatDateBR(c.lastContactDate)}</span>
                      )}
                    </div>
                  )}
                </td>
                <td className="py-2.5 px-4 text-slate-600">
                  <div>{c.phone || '—'}</div>
                  {c.address && <div className="text-xs text-slate-400 truncate max-w-[200px]">{c.address}</div>}
                </td>
                <td className="py-2.5 px-4"><CustomerStatusBadge item={item} /></td>
                <td className={`py-2.5 px-4 text-right font-mono tabular-nums font-semibold ${item.balanceDueCents > 0 ? 'text-slate-900' : 'text-slate-500'}`}>
                  {formatBRL(Math.max(0, item.balanceDueCents))}
                </td>
                <td className={`py-2.5 px-4 text-right font-mono tabular-nums font-medium ${item.overdueCents > 0 ? 'text-red-700' : 'text-slate-500'}`}>
                  {formatBRL(item.overdueCents)}
                </td>
                <td className="py-2.5 px-4 text-right">
                  {confirmDeleteId === c.id ? (
                    <div className="inline-flex items-center gap-2">
                      <button type="button" onClick={() => void onSafeDelete(c.id)} className="text-xs font-medium text-red-700 hover:underline whitespace-nowrap">
                        Confirmar
                      </button>
                      <button type="button" onClick={() => setConfirmDeleteId(null)} className="text-xs text-slate-500 hover:text-slate-800 whitespace-nowrap">
                        Cancelar
                      </button>
                    </div>
                  ) : (
                    <div className="inline-flex items-center gap-1">
                      {canEdit && onNewSale && (
                        <button type="button" onClick={() => onNewSale(c.id)} aria-label={`Nova venda para ${c.name}`} title="Nova venda" className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md">
                          <Receipt className="w-4 h-4" />
                        </button>
                      )}
                      <CustomerWhatsAppAction
                        item={item}
                        workspaceName={workspaceName}
                        workspacePixKey={workspacePixKey}
                        sharingCustomerId={sharingCustomerId}
                        onShareWhatsApp={onShareWhatsApp}
                        variant="desktop"
                      />
                      {canEdit && item.balanceDueCents > 0 && (
                        <button type="button" onClick={() => onRecordPayment(c.id)} title="Registrar recebimento" className="p-1.5 text-emerald-700 hover:bg-emerald-50 rounded-md">
                          <Wallet className="w-4 h-4" />
                        </button>
                      )}
                      <button type="button" onClick={() => onOpenReport(c.id)} title="Relatório de saldo devedor" className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md">
                        <FileSpreadsheet className="w-4 h-4" />
                      </button>
                      {canEdit && (
                        <>
                          <button type="button" onClick={() => onEditCustomer(c)} aria-label={`Editar ${c.name}`} className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md">
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(c.id)}
                            disabled={item.openSalesCount > 0}
                            title={item.openSalesCount > 0 ? 'Cliente possui vendas registradas' : `Excluir ${c.name}`}
                            className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-md disabled:opacity-30 disabled:pointer-events-none"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
