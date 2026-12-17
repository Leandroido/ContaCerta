import {
  FileSpreadsheet,
  History,
  Plus,
  Search,
  Wallet,
  X,
} from 'lucide-react';
import { SalesAnalyticsCharts } from '@/src/components/SalesAnalyticsCharts';
import { SalesItemsTab } from '@/src/components/sales/SalesItemsTab';
import { SalesListTab } from '@/src/components/sales/SalesListTab';
import { SalesPaymentsTab } from '@/src/components/sales/SalesPaymentsTab';
import { useSalesFilters } from '@/src/hooks/useSalesFilters';
import { formatBRL, formatDateBR } from '@/src/utils/ledger';
import type {
  CustomerBalanceSummary,
  Payment,
  Product,
  Sale,
  SaleItem,
  WorkspacePaymentMethod,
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

/**
 * Página de acompanhamento de Vendas, Itens Vendidos, Pagamentos e Valores a Receber.
 */
export function SalesPage({
  loading,
  canEdit,
  balances,
  products,
  sales,
  saleItems,
  payments,
  paymentMethods = [],
  onNewSale,
  onEditSale,
  onRecordPayment,
  onOpenReport,
  onCancelSale,
  onDeleteSale,
  onDeletePayment,
  hasTruncatedHistory,
  loadingOlderHistory,
  onLoadOlderHistory,
}: SalesPageProps) {
  const filters = useSalesFilters({
    balances,
    products,
    sales,
    saleItems,
    payments,
    onCancelSale,
    onDeleteSale,
    onDeletePayment,
  });

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div
        className={
          filters.selectedCustomerId === 'all'
            ? 'hidden md:flex md:items-end justify-between gap-4'
            : 'flex flex-col md:flex-row md:items-end justify-between gap-4'
        }
      >
        <div className="hidden md:block">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Itens Vendidos e Valor a Receber por Cliente
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Consulte cada produto vendido a prazo, registre novas vendas e dê baixa em recebimentos.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {filters.selectedCustomerId !== 'all' && (
            <button
              type="button"
              onClick={() => onOpenReport(filters.selectedCustomerId)}
              className="flex-1 sm:flex-none min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-2 px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
            >
              <FileSpreadsheet className="w-4 h-4" />
              Relatório do Cliente
            </button>
          )}
          {canEdit && (
            <>
              <button
                type="button"
                onClick={() =>
                  onRecordPayment(filters.selectedCustomerId !== 'all' ? filters.selectedCustomerId : undefined)
                }
                disabled={balances.length === 0}
                className="hidden md:inline-flex flex-1 sm:flex-none min-h-[44px] sm:min-h-0 items-center justify-center gap-2 px-3.5 py-2 text-sm font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 rounded-lg transition-colors whitespace-nowrap disabled:opacity-50"
              >
                <Wallet className="w-4 h-4" />
                Registrar Pagamento
              </button>
              <button
                type="button"
                onClick={() => onNewSale(filters.selectedCustomerId !== 'all' ? filters.selectedCustomerId : undefined)}
                className="hidden md:inline-flex w-full sm:w-auto min-h-[44px] sm:min-h-0 items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                Nova Venda
              </button>
            </>
          )}
        </div>
      </div>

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

      {hasTruncatedHistory && onLoadOlderHistory && (
        <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs sm:text-sm">
          <div className="flex items-center gap-2 text-amber-900 font-medium">
            <History className="w-4 h-4 text-amber-700 shrink-0" />
            <span>Há registros mais antigos de vendas e recebimentos que ainda não foram carregados na memória.</span>
          </div>
          <button
            type="button"
            disabled={loadingOlderHistory}
            onClick={() => void onLoadOlderHistory()}
            className="min-h-[38px] px-3.5 py-1.5 font-medium text-amber-900 bg-amber-100 hover:bg-amber-200 rounded-lg transition-colors whitespace-nowrap disabled:opacity-60 self-start sm:self-auto"
          >
            {loadingOlderHistory ? 'Carregando...' : 'Carregar registros antigos'}
          </button>
        </div>
      )}

      {/* Customer Scope Selector + Balance Strip */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex-1 max-w-md">
            <label className="block text-xs font-medium text-slate-500 mb-1.5">Filtrar por cliente</label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={
                  filters.customerFilterDropdownOpen
                    ? filters.customerFilterQuery
                    : filters.selectedCustomerSummaryForFilter
                      ? filters.selectedCustomerSummaryForFilter.customer.name
                      : ''
                }
                onClick={() => {
                  filters.setCustomerFilterDropdownOpen(true);
                  filters.setCustomerFilterQuery('');
                }}
                onFocus={() => {
                  filters.setCustomerFilterDropdownOpen(true);
                  filters.setCustomerFilterQuery('');
                }}
                onBlur={() => {
                  setTimeout(() => filters.setCustomerFilterDropdownOpen(false), 200);
                }}
                onChange={(e) => {
                  filters.setCustomerFilterQuery(e.target.value);
                  filters.setCustomerFilterDropdownOpen(true);
                }}
                placeholder={`Todos os clientes (${balances.length})...`}
                aria-label="Buscar cliente para filtro"
                className="w-full min-h-[44px] sm:min-h-0 pl-9 pr-9 py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
              {(filters.selectedCustomerId !== 'all' || filters.customerFilterQuery) && (
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    filters.setSelectedCustomerId('all');
                    filters.setCustomerFilterQuery('');
                    filters.setCustomerFilterDropdownOpen(false);
                  }}
                  aria-label="Limpar filtro de cliente"
                  className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[40px] min-w-[40px] flex items-center justify-center text-slate-400 hover:text-slate-700 rounded"
                >
                  <X className="w-4 h-4" />
                </button>
              )}

              {filters.customerFilterDropdownOpen && (
                <div className="absolute z-20 left-0 right-0 mt-1 bg-white border border-slate-200 rounded-lg shadow-lg max-h-60 overflow-y-auto divide-y divide-slate-100">
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      filters.setSelectedCustomerId('all');
                      filters.setCustomerFilterQuery('');
                      filters.setCustomerFilterDropdownOpen(false);
                    }}
                    className={`w-full min-h-[44px] px-3 py-2 text-left text-sm flex items-center justify-between gap-3 transition-colors ${
                      filters.selectedCustomerId === 'all'
                        ? 'bg-slate-100 font-medium text-slate-900'
                        : 'hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <span>Todos os clientes ({balances.length})</span>
                  </button>
                  {filters.filteredCustomerBalancesForFilter.length === 0 ? (
                    <div className="px-3 py-3 text-xs text-slate-500">
                      Nenhum cliente encontrado para "{filters.customerFilterQuery}".
                    </div>
                  ) : (
                    filters.filteredCustomerBalancesForFilter.map((b) => {
                      const isSelected = b.customer.id === filters.selectedCustomerId;
                      return (
                        <button
                          key={b.customer.id}
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => {
                            filters.setSelectedCustomerId(b.customer.id);
                            filters.setCustomerFilterQuery('');
                            filters.setCustomerFilterDropdownOpen(false);
                          }}
                          className={`w-full min-h-[44px] px-3 py-2.5 text-left text-sm flex items-center justify-between gap-3 transition-colors ${
                            isSelected ? 'bg-slate-100 font-medium text-slate-900' : 'hover:bg-slate-50 text-slate-700'
                          }`}
                        >
                          <div className="min-w-0">
                            <span className="truncate block font-medium">{b.customer.name}</span>
                            {(b.customer.phone || b.customer.document) && (
                              <span className="text-xs text-slate-500 truncate block">
                                {[b.customer.phone, b.customer.document].filter(Boolean).join(' · ')}
                              </span>
                            )}
                          </div>
                          <span className="text-xs font-mono tabular-nums text-slate-600 shrink-0">
                            A receber: {formatBRL(b.balanceDueCents)}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-5 sm:gap-8 pt-2 md:pt-0">
            <div>
              <span className="block text-xs text-slate-500">Total a Receber</span>
              <span className="text-base sm:text-lg font-bold font-mono tabular-nums text-slate-900">
                {formatBRL(filters.consolidatedTotals.due)}
              </span>
            </div>
            <div>
              <span className="block text-xs text-slate-500">Lucro no Período</span>
              <span
                className={`text-base sm:text-lg font-bold font-mono tabular-nums ${
                  filters.periodProfit.profitCents > 0
                    ? 'text-emerald-700'
                    : filters.periodProfit.profitCents < 0
                      ? 'text-red-700'
                      : 'text-slate-900'
                }`}
              >
                {formatBRL(filters.periodProfit.profitCents)}
              </span>
              <span className="block text-[11px] text-slate-500 leading-tight mt-0.5">
                {formatDateBR(filters.effectivePeriodStart).slice(0, 5)}–{formatDateBR(filters.effectivePeriodEnd).slice(0, 5)}
                {filters.periodProfit.marginPercent !== null
                  ? ` · ${filters.periodProfit.marginPercent.toFixed(1).replace('.', ',')}%`
                  : ''}
              </span>
              {filters.periodProfit.uncostedItemsCount > 0 && (
                <span className="block text-[10px] text-amber-700 leading-tight mt-0.5">
                  {filters.periodProfit.uncostedItemsCount}{' '}
                  {filters.periodProfit.uncostedItemsCount === 1 ? 'item sem custo' : 'itens sem custo'}
                </span>
              )}
            </div>
            <div className="col-span-2 sm:col-span-1">
              <span className="block text-xs text-slate-500">Total em Atraso</span>
              <span
                className={`text-base sm:text-lg font-bold font-mono tabular-nums ${
                  filters.consolidatedTotals.overdue > 0 ? 'text-red-700' : 'text-slate-500'
                }`}
              >
                {formatBRL(filters.consolidatedTotals.overdue)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Analytics Charts */}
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

      {/* Controls: Search + Sub-view Tabs */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={filters.search}
            onChange={(e) => filters.setSearch(e.target.value)}
            placeholder="Buscar produto, cliente ou observação..."
            className="w-full min-h-[44px] sm:min-h-0 pl-9 pr-3 py-2 text-base sm:text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
          <button
            type="button"
            onClick={() => filters.setTab('sales')}
            className={`flex-1 sm:flex-none min-h-[40px] sm:min-h-0 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              filters.tab === 'sales' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Vendas ({filters.filteredSales.length})
          </button>
          <button
            type="button"
            onClick={() => filters.setTab('items')}
            className={`flex-1 sm:flex-none min-h-[40px] sm:min-h-0 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              filters.tab === 'items' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Itens ({filters.filteredItems.length})
          </button>
          <button
            type="button"
            onClick={() => filters.setTab('payments')}
            className={`flex-1 sm:flex-none min-h-[40px] sm:min-h-0 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              filters.tab === 'payments' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Pagamentos ({filters.filteredPayments.length})
          </button>
        </div>
      </div>

      {filters.tab === 'sales' && (
        <SalesListTab
          loading={loading}
          canEdit={canEdit}
          salesStartDate={filters.salesStartDate}
          setSalesStartDate={filters.setSalesStartDate}
          salesEndDate={filters.salesEndDate}
          setSalesEndDate={filters.setSalesEndDate}
          filteredSales={filters.filteredSales}
          filteredSalesTotals={filters.filteredSalesTotals}
          confirmDeleteSaleId={filters.confirmDeleteSaleId}
          setConfirmDeleteSaleId={filters.setConfirmDeleteSaleId}
          onEditSale={onEditSale}
          onCancelSale={filters.handleSafeCancelSale}
          onDeleteSale={filters.handleSafeDeleteSale}
        />
      )}

      {filters.tab === 'items' && (
        <SalesItemsTab
          loading={loading}
          canEdit={canEdit}
          selectedCustomerId={filters.selectedCustomerId}
          itemsStartDate={filters.itemsStartDate}
          setItemsStartDate={filters.setItemsStartDate}
          itemsEndDate={filters.itemsEndDate}
          setItemsEndDate={filters.setItemsEndDate}
          selectedItemFilter={filters.selectedItemFilter}
          setSelectedItemFilter={filters.setSelectedItemFilter}
          distinctProductNames={filters.distinctProductNames}
          filteredItems={filters.filteredItems}
          filteredItemsTotals={filters.filteredItemsTotals}
          customerMap={filters.customerMap}
          todayIso={filters.todayIso}
          confirmDeleteSaleId={filters.confirmDeleteSaleId}
          setConfirmDeleteSaleId={filters.setConfirmDeleteSaleId}
          onSelectCustomer={filters.setSelectedCustomerId}
          onNewSale={onNewSale}
          onEditSale={onEditSale}
          onDeleteSale={filters.handleSafeDeleteSale}
        />
      )}

      {filters.tab === 'payments' && (
        <SalesPaymentsTab
          loading={loading}
          canEdit={canEdit}
          filteredPayments={filters.filteredPayments}
          customerMap={filters.customerMap}
          paymentMethods={paymentMethods}
          confirmDeletePaymentId={filters.confirmDeletePaymentId}
          setConfirmDeletePaymentId={filters.setConfirmDeletePaymentId}
          onDeletePayment={filters.handleSafeDeletePayment}
        />
      )}
    </div>
  );
}
