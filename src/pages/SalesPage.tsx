import { X } from 'lucide-react';
import { SalesAnalyticsCharts } from '@/src/components/SalesAnalyticsCharts';
import { TruncatedHistoryBanner } from '@/src/components/TruncatedHistoryBanner';
import { SalesControlsBar } from '@/src/components/sales/SalesControlsBar';
import { SalesCustomerFilterStrip } from '@/src/components/sales/SalesCustomerFilterStrip';
import { SalesHeader } from '@/src/components/sales/SalesHeader';
import { SalesItemsTab } from '@/src/components/sales/SalesItemsTab';
import { SalesListTab } from '@/src/components/sales/SalesListTab';
import { SalesPaymentsTab } from '@/src/components/sales/SalesPaymentsTab';
import { useSalesFilters } from '@/src/hooks/useSalesFilters';
import type {
  CustomerBalanceSummary, Payment, Product, Sale, SaleItem, WorkspacePaymentMethod,
} from '@/src/types/ledger';

interface SalesPageProps {
  loading: boolean;
  canEdit: boolean;
  balances: CustomerBalanceSummary[];
  products: Product[];
  sales: Sale[];
  saleItems: SaleItem[];
  payments: Payment[];
  paymentMethods?: WorkspacePaymentMethod[];
  onNewSale: (customerId?: string) => void;
  onEditSale: (saleId: string) => void;
  onRecordPayment: (customerId?: string) => void;
  onOpenReport: (customerId: string) => void;
  onCancelSale: (saleId: string) => Promise<void>;
  onDeleteSale: (saleId: string) => Promise<void>;
  onDeletePayment: (paymentId: string) => Promise<void>;
  hasTruncatedHistory?: boolean;
  loadingOlderHistory?: boolean;
  onLoadOlderHistory?: () => Promise<void>;
}

/** Página de acompanhamento de Vendas, Itens Vendidos, Pagamentos e Valores a Receber. */
export function SalesPage({
  loading, canEdit, balances, products, sales, saleItems, payments, paymentMethods = [],
  onNewSale, onEditSale, onRecordPayment, onOpenReport, onCancelSale, onDeleteSale,
  onDeletePayment, hasTruncatedHistory, loadingOlderHistory, onLoadOlderHistory,
}: SalesPageProps) {
  const filters = useSalesFilters({
    balances, products, sales, saleItems, payments, onCancelSale, onDeleteSale, onDeletePayment,
  });

  return (
    <div className="flex flex-col gap-6">
      <SalesHeader
        selectedCustomerId={filters.selectedCustomerId}
        canEdit={canEdit}
        hasCustomers={balances.length > 0}
        onOpenReport={onOpenReport}
        onRecordPayment={onRecordPayment}
        onNewSale={onNewSale}
      />

      {filters.actionError && (
        <div className="p-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg flex items-center justify-between gap-2">
          <span>{filters.actionError}</span>
          <button
            type="button"
            onClick={() => filters.setActionError(null)}
            aria-label="Fechar aviso"
            className="text-red-700 hover:text-red-900 p-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <TruncatedHistoryBanner
        hasTruncatedHistory={hasTruncatedHistory}
        loadingOlderHistory={loadingOlderHistory}
        onLoadOlderHistory={onLoadOlderHistory}
      />

      <SalesCustomerFilterStrip
        totalCustomersCount={balances.length}
        selectedCustomerId={filters.selectedCustomerId}
        setSelectedCustomerId={filters.setSelectedCustomerId}
        selectedCustomerSummary={filters.selectedCustomerSummaryForFilter}
        filteredCustomerBalances={filters.filteredCustomerBalancesForFilter}
        customerFilterQuery={filters.customerFilterQuery}
        setCustomerFilterQuery={filters.setCustomerFilterQuery}
        dropdownOpen={filters.customerFilterDropdownOpen}
        setDropdownOpen={filters.setCustomerFilterDropdownOpen}
        consolidatedTotals={filters.consolidatedTotals}
        periodProfit={filters.periodProfit}
        effectivePeriodStart={filters.effectivePeriodStart}
        effectivePeriodEnd={filters.effectivePeriodEnd}
      />

      {!loading && (
        <SalesAnalyticsCharts
          sales={sales}
          saleItems={saleItems}
          selectedCustomerId={filters.selectedCustomerId}
          preset={filters.periodPreset}
          startDate={filters.effectivePeriodStart}
          endDate={filters.effectivePeriodEnd}
          onSelectPreset={filters.handleSelectPeriodPreset}
          onCustomDateChange={filters.handleCustomPeriodDateChange}
        />
      )}

      <SalesControlsBar
        search={filters.search}
        setSearch={filters.setSearch}
        tab={filters.tab}
        setTab={filters.setTab}
        salesCount={filters.filteredSales.length}
        itemsCount={filters.filteredItems.length}
        paymentsCount={filters.filteredPayments.length}
      />

      {filters.tab === 'sales' && (
        <SalesListTab
          loading={loading} canEdit={canEdit}
          salesStartDate={filters.salesStartDate} setSalesStartDate={filters.setSalesStartDate}
          salesEndDate={filters.salesEndDate} setSalesEndDate={filters.setSalesEndDate}
          filteredSales={filters.filteredSales} filteredSalesTotals={filters.filteredSalesTotals}
          confirmDeleteSaleId={filters.confirmDeleteSaleId} setConfirmDeleteSaleId={filters.setConfirmDeleteSaleId}
          onEditSale={onEditSale} onCancelSale={filters.handleSafeCancelSale} onDeleteSale={filters.handleSafeDeleteSale}
        />
      )}
      {filters.tab === 'items' && (
        <SalesItemsTab
          loading={loading} canEdit={canEdit} selectedCustomerId={filters.selectedCustomerId}
          itemsStartDate={filters.itemsStartDate} setItemsStartDate={filters.setItemsStartDate}
          itemsEndDate={filters.itemsEndDate} setItemsEndDate={filters.setItemsEndDate}
          selectedItemFilter={filters.selectedItemFilter} setSelectedItemFilter={filters.setSelectedItemFilter}
          distinctProductNames={filters.distinctProductNames} filteredItems={filters.filteredItems}
          filteredItemsTotals={filters.filteredItemsTotals} customerMap={filters.customerMap}
          todayIso={filters.todayIso} confirmDeleteSaleId={filters.confirmDeleteSaleId}
          setConfirmDeleteSaleId={filters.setConfirmDeleteSaleId} onSelectCustomer={filters.setSelectedCustomerId}
          onNewSale={onNewSale} onEditSale={onEditSale} onDeleteSale={filters.handleSafeDeleteSale}
        />
      )}
      {filters.tab === 'payments' && (
        <SalesPaymentsTab
          loading={loading} canEdit={canEdit} filteredPayments={filters.filteredPayments}
          customerMap={filters.customerMap} paymentMethods={paymentMethods}
          confirmDeletePaymentId={filters.confirmDeletePaymentId} setConfirmDeletePaymentId={filters.setConfirmDeletePaymentId}
          onDeletePayment={filters.handleSafeDeletePayment}
        />
      )}
    </div>
  );
}
