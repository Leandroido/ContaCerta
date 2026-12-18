/**
 * Badges de situação financeira do cliente (desktop e versão móvel com data da cobrança).
 */
import { AlertCircle, CheckCircle2, MessageCircle } from 'lucide-react';
import type { CustomerBalanceSummary } from '@/src/types/ledger';
import { formatBRL, formatDateBR } from '@/src/utils/ledger';

/** Exibe o status financeiro completo do cliente (em atraso, em dia, crédito ou quitado). */
export function OverviewCustomerStatusBadge({ item }: { item: CustomerBalanceSummary }) {
  if (item.status === 'em_atraso') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700">
        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
        Em atraso ({formatBRL(item.overdueCents)})
      </span>
    );
  }
  if (item.status === 'em_dia') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        Em dia
      </span>
    );
  }
  if (item.status === 'credito') {
    return <span className="text-xs font-medium text-emerald-700">Saldo a favor</span>;
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
      Quitado
    </span>
  );
}

/** No mobile, prioriza exibir "Cobrado em DD/MM/AAAA" quando houver registro de contato em saldo aberto. */
export function OverviewMobileStatusBadge({ item }: { item: CustomerBalanceSummary }) {
  if (item.customer.lastContactDate && (item.status === 'em_dia' || item.status === 'em_atraso')) {
    const colorClass = item.status === 'em_atraso' ? 'text-red-700' : 'text-emerald-700';
    return (
      <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${colorClass}`}>
        <MessageCircle className="w-3.5 h-3.5 shrink-0" />
        Cobrado em {formatDateBR(item.customer.lastContactDate)}
      </span>
    );
  }
  return <OverviewCustomerStatusBadge item={item} />;
}
