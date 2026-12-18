/**
 * Badge de situação da conta do cliente na tela de Clientes.
 */
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import type { CustomerBalanceSummary } from '@/src/types/ledger';

/** Renderiza o indicador visual de inadimplência, aberto, crédito ou quitado. */
export function CustomerStatusBadge({ item }: { item: CustomerBalanceSummary }) {
  if (item.status === 'em_atraso') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700">
        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
        Em atraso
      </span>
    );
  }
  if (item.status === 'em_dia') {
    return <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700">Em aberto</span>;
  }
  if (item.status === 'credito') {
    return <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">Saldo a favor</span>;
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
      Quitado
    </span>
  );
}
