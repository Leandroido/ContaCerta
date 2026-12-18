/**
 * Lista em cartões para dispositivos móveis dos clientes na Visão Geral.
 */
import { FileSpreadsheet, MessageCircle, Wallet } from 'lucide-react';
import { OverviewMobileStatusBadge } from '@/src/components/overview/OverviewCustomerStatusBadge';
import type { OverviewCustomerListProps } from '@/src/types/overview';
import { formatBRL } from '@/src/utils/ledger';
import { buildQuickChargeWhatsAppUrl } from '@/src/utils/whatsapp';

/** Renderiza os clientes com saldo, status/data de cobrança e atalhos móveis. */
export function OverviewCustomerMobileList({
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
    <div className="md:hidden divide-y divide-slate-100">
      {displayedCustomers.map((item) => (
        <div key={item.customer.id} className="px-3.5 py-3 flex items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            {canEdit ? (
              <button
                type="button"
                onClick={() => onNewSale(item.customer.id)}
                className="font-semibold text-sm text-slate-900 hover:underline text-left truncate block max-w-full"
              >
                {item.customer.name}
              </button>
            ) : (
              <p className="font-semibold text-sm text-slate-900 truncate">{item.customer.name}</p>
            )}
            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
              <OverviewMobileStatusBadge item={item} />
              <span className="text-slate-300" aria-hidden="true">·</span>
              <span className="font-mono tabular-nums font-semibold text-slate-900">
                A receber: {formatBRL(Math.max(0, item.balanceDueCents))}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {item.balanceDueCents > 0 &&
              (onShareWhatsApp ? (
                <button
                  type="button"
                  onClick={() => onShareWhatsApp(item.customer.id)}
                  disabled={sharingCustomerId === item.customer.id}
                  aria-label={`Cobrar ${item.customer.name} no WhatsApp`}
                  title="Cobrar no WhatsApp (gerar imagem)"
                  className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-emerald-700 bg-white border border-emerald-200 hover:bg-emerald-50 rounded-lg transition-colors disabled:opacity-50"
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
                  className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-emerald-700 bg-white border border-emerald-200 hover:bg-emerald-50 rounded-lg transition-colors"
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
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-emerald-800 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 rounded-lg transition-colors"
              >
                <Wallet className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => onOpenReport(item.customer.id)}
              aria-label={`Relatório de ${item.customer.name}`}
              title="Relatório"
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
            >
              <FileSpreadsheet className="w-4 h-4" />
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
