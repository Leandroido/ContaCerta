/**
 * Tabela desktop dos clientes exibidos na Visão Geral.
 */
import { FileSpreadsheet, MessageCircle, Wallet } from 'lucide-react';
import { OverviewCustomerStatusBadge } from '@/src/components/overview/OverviewCustomerStatusBadge';
import type { OverviewCustomerListProps } from '@/src/types/overview';
import { formatBRL, formatDateBR } from '@/src/utils/ledger';
import { buildQuickChargeWhatsAppUrl } from '@/src/utils/whatsapp';

/** Renderiza a tabela de saldos, situação, data de cobrança e ações rápidas em telas médias/grandes. */
export function OverviewCustomerDesktopTable({
  displayedCustomers,
  canEdit,
  workspaceName,
  workspacePixKey,
  sharingCustomerId,
  onNewSale,
  onRecordPayment,
  onOpenReport,
  onShareWhatsApp,
}: OverviewCustomerListProps) {
  return (
    <div className="hidden md:block overflow-x-auto">
      <table className="w-full text-left border-collapse">
        <thead>
          <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
            <th className="py-2.5 px-5">Cliente</th>
            <th className="py-2.5 px-4">Situação</th>
            <th className="py-2.5 px-4 text-right">Total a Receber</th>
            <th className="py-2.5 px-5 text-right">Ações</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 text-sm">
          {displayedCustomers.map((item) => (
            <tr key={item.customer.id} className="hover:bg-slate-50 transition-colors">
              <td className="py-2.5 px-5">
                {canEdit ? (
                  <button
                    type="button"
                    onClick={() => onNewSale(item.customer.id)}
                    className="font-medium text-slate-900 hover:underline text-left"
                  >
                    {item.customer.name}
                  </button>
                ) : (
                  <span className="font-medium text-slate-900">{item.customer.name}</span>
                )}
              </td>
              <td className="py-2.5 px-4">
                <div><OverviewCustomerStatusBadge item={item} /></div>
                {item.customer.lastContactDate && (
                  <div className="text-xs text-emerald-700 font-medium mt-0.5">
                    Cobrado em {formatDateBR(item.customer.lastContactDate)}
                  </div>
                )}
              </td>
              <td className="py-2.5 px-4 text-right font-mono tabular-nums font-medium text-slate-900">
                {formatBRL(Math.max(0, item.balanceDueCents))}
              </td>
              <td className="py-2.5 px-5 text-right">
                <div className="inline-flex items-center gap-1.5">
                  {item.balanceDueCents > 0 &&
                    (onShareWhatsApp ? (
                      <button
                        type="button"
                        onClick={() => onShareWhatsApp(item.customer.id)}
                        disabled={sharingCustomerId === item.customer.id}
                        aria-label={`Cobrar ${item.customer.name} no WhatsApp`}
                        title="Cobrar no WhatsApp (gerar imagem)"
                        className="p-2 text-emerald-700 hover:bg-emerald-50 rounded-lg transition-colors disabled:opacity-50"
                      >
                        <MessageCircle className={`w-4 h-4 ${sharingCustomerId === item.customer.id ? 'animate-pulse text-emerald-500' : ''}`} />
                      </button>
                    ) : (
                      <a
                        href={buildQuickChargeWhatsAppUrl(item, workspaceName, workspacePixKey)}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Cobrar ${item.customer.name} no WhatsApp`}
                        title="Cobrar no WhatsApp"
                        className="p-2 text-emerald-700 hover:bg-emerald-50 rounded-lg transition-colors"
                      >
                        <MessageCircle className="w-4 h-4" />
                      </a>
                    ))}
                  {canEdit && item.balanceDueCents > 0 && (
                    <button
                      type="button"
                      onClick={() => onRecordPayment(item.customer.id)}
                      aria-label={`Abater pagamento de ${item.customer.name}`}
                      title="Abater pagamento"
                      className="p-2 text-emerald-700 hover:bg-emerald-50 rounded-lg transition-colors"
                    >
                      <Wallet className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onOpenReport(item.customer.id)}
                    aria-label={`Relatório de ${item.customer.name}`}
                    title="Relatório"
                    className="p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
                  >
                    <FileSpreadsheet className="w-4 h-4" />
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
