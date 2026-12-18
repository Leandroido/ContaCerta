import { DebtReportHeader } from '@/src/components/debtReport/DebtReportHeader';
import { DebtReportSalesCards } from '@/src/components/debtReport/DebtReportSalesCards';
import { DebtReportSalesTable } from '@/src/components/debtReport/DebtReportSalesTable';
import { DebtReportToolbar } from '@/src/components/debtReport/DebtReportToolbar';
import { DebtShareModal } from '@/src/components/DebtShareModal';
import { TruncatedHistoryBanner } from '@/src/components/TruncatedHistoryBanner';
import { useDebtReportShare } from '@/src/hooks/useDebtReportShare';
import { getCompanyInitials } from '@/src/services/logoService';
import { formatBRL } from '@/src/utils/ledger';
import type {
  CustomerBalanceSummary, Payment, Sale, SaleItem, WorkspacePaymentMethod,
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

/** Página de Relatório e Extrato Individual de Saldo Devedor por Cliente. */
export function DebtReportPage({
  loading, canEdit, workspaceName, workspaceLogo, workspacePixKey, balances, sales,
  saleItems, payments, paymentMethods = [], selectedCustomerId, onSelectCustomer,
  onRecordPayment, onEditSale, hasTruncatedHistory, loadingOlderHistory,
  onLoadOlderHistory, onRecordContact,
}: DebtReportPageProps) {
  const report = useDebtReportShare({
    workspaceName, workspaceLogo, workspacePixKey, balances, sales,
    saleItems, payments, paymentMethods, selectedCustomerId, onRecordContact,
  });

  const companyDisplayName = workspaceName.trim() || 'Minha Empresa';
  const companyInitials = getCompanyInitials(companyDisplayName);
  const { statement } = report;

  return (
    <div className="flex flex-col gap-6 print:block print:space-y-0">
      <DebtReportToolbar
        hasStatement={Boolean(statement)}
        canEdit={canEdit}
        customerId={statement?.summary.customer.id ?? ''}
        balanceDueCents={statement?.summary.balanceDueCents ?? 0}
        sharingWhatsApp={report.sharingWhatsApp}
        copied={report.copied}
        onRecordPayment={onRecordPayment}
        onShareWhatsApp={report.handleShareWhatsApp}
        onCopyWhatsApp={report.handleCopyWhatsApp}
        onExportCsv={report.handleExportCsv}
      />

      {report.actionFeedback && (
        <div
          className={`no-print p-3 text-sm rounded-lg border ${
            report.actionFeedback.type === 'error'
              ? 'text-red-800 bg-red-50 border-red-200'
              : 'text-emerald-800 bg-emerald-50 border-emerald-200'
          }`}
        >
          {report.actionFeedback.text}
        </div>
      )}

      <TruncatedHistoryBanner
        hasTruncatedHistory={hasTruncatedHistory}
        loadingOlderHistory={loadingOlderHistory}
        onLoadOlderHistory={onLoadOlderHistory}
        className="no-print"
      />

      {report.debtorBalances.length > 0 && (
        <div className="no-print bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4">
          <label className="text-sm font-medium text-slate-700 whitespace-nowrap">Selecionar cliente:</label>
          <select
            value={report.effectiveCustomerId}
            onChange={(e) => onSelectCustomer(e.target.value)}
            className="flex-1 max-w-md min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
          >
            {report.debtorBalances.map((b) => (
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
          <DebtReportHeader
            workspaceLogo={workspaceLogo}
            companyDisplayName={companyDisplayName}
            companyInitials={companyInitials}
            workspacePixKey={workspacePixKey}
            customer={statement.summary.customer}
            balanceDueCents={statement.summary.balanceDueCents}
          />
          <div className="space-y-3">
            <h3 className="text-base font-semibold text-slate-900">Vendas a Receber e Itens</h3>
            {report.receivableSales.length === 0 ? (
              <p className="text-sm text-slate-500 py-4">Nenhuma venda a receber em aberto para este cliente.</p>
            ) : (
              <>
                <DebtReportSalesCards receivableSales={report.receivableSales} canEdit={canEdit} onEditSale={onEditSale} />
                <DebtReportSalesTable receivableSales={report.receivableSales} canEdit={canEdit} onEditSale={onEditSale} />
              </>
            )}
          </div>
        </div>
      )}

      <DebtShareModal
        shareModal={report.shareModal}
        copiedImage={report.copiedImage}
        onClose={report.closeShareModal}
        onCopyImage={report.handleCopyModalImage}
      />
    </div>
  );
}
