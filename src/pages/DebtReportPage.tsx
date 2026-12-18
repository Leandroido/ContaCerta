import { Check, Copy, Download, MessageCircle, Pencil, Printer, Wallet } from 'lucide-react';
import { DebtShareModal } from '@/src/components/DebtShareModal';
import { TruncatedHistoryBanner } from '@/src/components/TruncatedHistoryBanner';
import { useDebtReportShare } from '@/src/hooks/useDebtReportShare';
import { getCompanyInitials } from '@/src/services/logoService';
import { formatBRL, formatDateBR, getTodayISODate } from '@/src/utils/ledger';
import type {
  CustomerBalanceSummary,
  Payment,
  Sale,
  SaleItem,
  WorkspacePaymentMethod,
} from '@/src/types/ledger';

interface DebtReportPageProps {
  loading: boolean;
  canEdit: boolean;
  workspaceName: string;
  workspaceLogo: string | null;
  workspacePixKey?: string;
  balances: CustomerBalanceSummary[];
  sales: Sale[];
  saleItems: SaleItem[];
  payments: Payment[];
  paymentMethods?: WorkspacePaymentMethod[];
  selectedCustomerId: string;
  onSelectCustomer: (customerId: string) => void;
  onRecordPayment: (customerId: string) => void;
  onEditSale: (saleId: string) => void;
  hasTruncatedHistory?: boolean;
  loadingOlderHistory?: boolean;
  onLoadOlderHistory?: () => Promise<void>;
  onRecordContact?: (customerId: string, contactDate: string, note: string) => Promise<void>;
}

/**
 * Página de Relatório e Extrato Individual de Saldo Devedor por Cliente.
 */
export function DebtReportPage({
  loading,
  canEdit,
  workspaceName,
  workspaceLogo,
  workspacePixKey,
  balances,
  sales,
  saleItems,
  payments,
  paymentMethods = [],
  selectedCustomerId,
  onSelectCustomer,
  onRecordPayment,
  onEditSale,
  hasTruncatedHistory,
  loadingOlderHistory,
  onLoadOlderHistory,
  onRecordContact,
}: DebtReportPageProps) {
  const {
    debtorBalances,
    effectiveCustomerId,
    statement,
    receivableSales,
    copied,
    sharingWhatsApp,
    shareModal,
    copiedImage,
    actionFeedback,
    closeShareModal,
    handleExportCsv,
    handleCopyWhatsApp,
    handleShareWhatsApp,
    handleCopyModalImage,
  } = useDebtReportShare({
    workspaceName,
    workspaceLogo,
    workspacePixKey,
    balances,
    sales,
    saleItems,
    payments,
    paymentMethods,
    selectedCustomerId,
    onRecordContact,
  });

  const companyDisplayName = workspaceName.trim() || 'Minha Empresa';
  const companyInitials = getCompanyInitials(companyDisplayName);

  return (
    <div className="flex flex-col gap-6 print:block print:space-y-0">
      {/* Toolbar (hidden on print) */}
      <div
        className={
          statement
            ? 'no-print flex flex-col lg:flex-row lg:items-end justify-between gap-4'
            : 'no-print hidden md:flex md:items-end justify-between gap-4'
        }
      >
        <div className="hidden md:block">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Relatório de Saldo Devedor Individual
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Extrato simplificado por cliente com valor devido e vendas a receber.
          </p>
        </div>

        {statement && (
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 shrink-0">
            {canEdit && statement.summary.balanceDueCents > 0 && (
              <button
                type="button"
                onClick={() => onRecordPayment(statement.summary.customer.id)}
                className="min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 rounded-lg transition-colors whitespace-nowrap"
              >
                <Wallet className="w-4 h-4" />
                Abater / Quitar
              </button>
            )}
            <button
              type="button"
              onClick={handleShareWhatsApp}
              disabled={sharingWhatsApp}
              className="min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-medium text-emerald-800 bg-white border border-emerald-300 hover:bg-emerald-50 rounded-lg transition-colors whitespace-nowrap disabled:opacity-60"
            >
              <MessageCircle className="w-4 h-4" />
              {sharingWhatsApp ? 'Gerando...' : 'Compartilhar WhatsApp'}
            </button>
            <button
              type="button"
              onClick={handleCopyWhatsApp}
              className="min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-700" /> : <Copy className="w-4 h-4" />}
              {copied ? 'Copiado' : 'Copiar Resumo'}
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              Exportar CSV
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="col-span-2 sm:col-span-1 min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap"
            >
              <Printer className="w-4 h-4" />
              Imprimir
            </button>
          </div>
        )}
      </div>

      {actionFeedback && (
        <div
          className={`no-print p-3 text-sm rounded-lg border ${
            actionFeedback.type === 'error'
              ? 'text-red-800 bg-red-50 border-red-200'
              : 'text-emerald-800 bg-emerald-50 border-emerald-200'
          }`}
        >
          {actionFeedback.text}
        </div>
      )}

      <TruncatedHistoryBanner
        hasTruncatedHistory={hasTruncatedHistory}
        loadingOlderHistory={loadingOlderHistory}
        onLoadOlderHistory={onLoadOlderHistory}
        className="no-print"
      />

      {/* Customer Picker (hidden on print) */}
      {debtorBalances.length > 0 && (
        <div className="no-print bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4">
          <label className="text-sm font-medium text-slate-700 whitespace-nowrap">Selecionar cliente:</label>
          <select
            value={effectiveCustomerId}
            onChange={(e) => onSelectCustomer(e.target.value)}
            className="flex-1 max-w-md min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
          >
            {debtorBalances.map((b) => (
              <option key={b.customer.id} value={b.customer.id}>
                {b.customer.name} — {formatBRL(b.balanceDueCents)}
              </option>
            ))}
          </select>
        </div>
      )}

      {loading ? (
        <div className="bg-white border border-slate-200 rounded-xl p-8 space-y-4 animate-pulse">
          <div className="h-6 w-64 bg-slate-100 rounded" />
          <div className="h-24 w-full bg-slate-100 rounded" />
        </div>
      ) : !statement ? (
        <div className="bg-white border border-slate-200 rounded-xl py-14 px-6 text-center space-y-2">
          <p className="text-base font-medium text-slate-900">
            {balances.length === 0 ? 'Nenhum cliente cadastrado' : 'Nenhum cliente com contas a pagar'}
          </p>
          <p className="text-sm text-slate-500">
            {balances.length === 0
              ? 'Cadastre um cliente primeiro para gerar o relatório individual de saldo devedor.'
              : 'Todos os clientes estão quitados ou sem vendas a receber em aberto no momento.'}
          </p>
        </div>
      ) : (
        <div className="print-only-container bg-white border border-slate-200 rounded-xl p-4 sm:p-8 space-y-6">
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
                <h2 className="text-xl sm:text-2xl font-bold text-slate-900">{statement.summary.customer.name}</h2>
                {(statement.summary.customer.document ||
                  statement.summary.customer.phone ||
                  statement.summary.customer.address) && (
                  <div className="text-xs text-slate-600 flex flex-wrap items-center gap-x-2 gap-y-1 pt-1">
                    {statement.summary.customer.document && (
                      <span>CPF/CNPJ: {statement.summary.customer.document}</span>
                    )}
                    {statement.summary.customer.document && statement.summary.customer.phone && (
                      <span aria-hidden="true">·</span>
                    )}
                    {statement.summary.customer.phone && <span>Telefone: {statement.summary.customer.phone}</span>}
                    {statement.summary.customer.address && (
                      <>
                        {(statement.summary.customer.document || statement.summary.customer.phone) && (
                          <span aria-hidden="true">·</span>
                        )}
                        <span>{statement.summary.customer.address}</span>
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
                  {formatBRL(Math.max(0, statement.summary.balanceDueCents))}
                </span>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="text-base font-semibold text-slate-900">Vendas a Receber e Itens</h3>
            {receivableSales.length === 0 ? (
              <p className="text-sm text-slate-500 py-4">Nenhuma venda a receber em aberto para este cliente.</p>
            ) : (
              <>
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
                                  <div
                                    key={item.id}
                                    className="flex items-baseline justify-between gap-4 text-xs text-slate-800"
                                  >
                                    <span>
                                      {item.quantity} {item.unitSnapshot} × {item.productNameSnapshot}{' '}
                                      <span className="text-slate-500 font-mono">
                                        ({formatBRL(item.unitPriceCents)})
                                      </span>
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
                                <span className="font-mono tabular-nums whitespace-nowrap">
                                  -{formatBRL(sale.discountCents!)}
                                </span>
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
              </>
            )}
          </div>
        </div>
      )}

      <DebtShareModal
        shareModal={shareModal}
        copiedImage={copiedImage}
        onClose={closeShareModal}
        onCopyImage={handleCopyModalImage}
      />
    </div>
  );
}
