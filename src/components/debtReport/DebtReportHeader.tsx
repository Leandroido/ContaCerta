import { formatBRL, formatDateBR, getTodayISODate } from '@/src/utils/ledger';
import type { Customer } from '@/src/types/ledger';

interface DebtReportHeaderProps {
  workspaceLogo: string | null;
  companyDisplayName: string;
  companyInitials: string;
  workspacePixKey?: string;
  customer: Customer;
  balanceDueCents: number;
}

/**
 * Cabeçalho imprimível do extrato com identidade da empresa, dados do cliente e valor devido.
 */
export function DebtReportHeader({
  workspaceLogo,
  companyDisplayName,
  companyInitials,
  workspacePixKey,
  customer,
  balanceDueCents,
}: DebtReportHeaderProps) {
  const hasContactDetails = Boolean(customer.document || customer.phone || customer.address);

  return (
    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-slate-200">
      <div className="space-y-3 min-w-0">
        <div className="flex items-center gap-3">
          {workspaceLogo ? (
            <img
              src={workspaceLogo}
              alt={companyDisplayName}
              className="h-11 max-w-[160px] w-auto object-contain shrink-0"
            />
          ) : (
            <div
              aria-hidden="true"
              className="w-10 h-10 rounded-lg bg-slate-900 text-white font-display font-bold text-sm flex items-center justify-center shrink-0"
            >
              {companyInitials}
            </div>
          )}
          <div className="min-w-0">
            <p className="text-base font-bold text-slate-900 truncate">{companyDisplayName}</p>
            <p className="text-xs text-slate-500 truncate">
              Relatório de Conta
              {workspacePixKey?.trim() ? ` · Pix: ${workspacePixKey.trim()}` : ''}
            </p>
          </div>
        </div>

        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900">{customer.name}</h2>
          {hasContactDetails && (
            <div className="text-xs text-slate-600 flex flex-wrap items-center gap-x-2 gap-y-1 pt-1">
              {customer.document && <span>CPF/CNPJ: {customer.document}</span>}
              {customer.document && customer.phone && <span aria-hidden="true">·</span>}
              {customer.phone && <span>Telefone: {customer.phone}</span>}
              {customer.address && (
                <>
                  {(customer.document || customer.phone) && <span aria-hidden="true">·</span>}
                  <span>{customer.address}</span>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="flex sm:flex-col items-baseline sm:items-end justify-between gap-2 shrink-0 border-t sm:border-t-0 pt-3 sm:pt-0 border-slate-100">
        <p className="text-xs text-slate-500">Emitido em {formatDateBR(getTodayISODate())}</p>
        <div className="text-right">
          <span className="block text-xs font-medium text-slate-500">Valor Devido</span>
          <span className="text-2xl font-bold font-mono tabular-nums text-slate-900">
            {formatBRL(Math.max(0, balanceDueCents))}
          </span>
        </div>
      </div>
    </div>
  );
}
