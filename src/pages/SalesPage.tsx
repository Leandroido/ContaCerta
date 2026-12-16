import {
  AlertCircle,
  Ban,
  FileSpreadsheet,
  History,
  Pencil,
  Plus,
  Search,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { SalesAnalyticsCharts } from '@/src/components/SalesAnalyticsCharts';
import { useSalesFilters } from '@/src/hooks/useSalesFilters';
import { formatBRL, formatDateBR, getPaymentMethodLabel } from '@/src/utils/ledger';
import { formatQuantityBR } from '@/src/utils/salesAnalytics';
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
                onClick={() => onRecordPayment(filters.selectedCustomerId !== 'all' ? filters.selectedCustomerId : undefined)}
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
                      filters.selectedCustomerId === 'all' ? 'bg-slate-100 font-medium text-slate-900' : 'hover:bg-slate-50 text-slate-700'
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

      {/* Sub-view Period / Item Filters + Totals */}
      {filters.tab === 'sales' && (
        <div className="bg-white border border-slate-200 rounded-xl px-4 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-end gap-2.5">
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">De</label>
              <input
                type="date"
                value={filters.salesStartDate}
                onChange={(e) => filters.setSalesStartDate(e.target.value)}
                className="min-h-[42px] sm:min-h-0 px-2.5 py-1.5 text-sm sm:text-xs font-mono bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Até</label>
              <input
                type="date"
                value={filters.salesEndDate}
                onChange={(e) => filters.setSalesEndDate(e.target.value)}
                className="min-h-[42px] sm:min-h-0 px-2.5 py-1.5 text-sm sm:text-xs font-mono bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
            {(filters.salesStartDate || filters.salesEndDate) && (
              <button
                type="button"
                onClick={() => {
                  filters.setSalesStartDate('');
                  filters.setSalesEndDate('');
                }}
                className="min-h-[42px] sm:min-h-0 inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg"
              >
                <X className="w-3.5 h-3.5" />
                Limpar período
              </button>
            )}
          </div>

          <div className="flex items-baseline justify-between lg:justify-end gap-3 border-t lg:border-t-0 pt-2.5 lg:pt-0 border-slate-100">
            <span className="text-xs text-slate-500">
              Total de vendas ({filters.filteredSalesTotals.activeCount}{' '}
              {filters.filteredSalesTotals.activeCount === 1 ? 'venda' : 'vendas'}):
            </span>
            <span className="text-base font-bold font-mono tabular-nums text-slate-900">
              {formatBRL(filters.filteredSalesTotals.totalCents)}
            </span>
          </div>
        </div>
      )}

      {filters.tab === 'items' && (
        <div className="bg-white border border-slate-200 rounded-xl px-4 py-3.5 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="flex flex-wrap items-end gap-2.5">
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">De</label>
              <input
                type="date"
                value={filters.itemsStartDate}
                onChange={(e) => filters.setItemsStartDate(e.target.value)}
                className="min-h-[42px] sm:min-h-0 px-2.5 py-1.5 text-sm sm:text-xs font-mono bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Até</label>
              <input
                type="date"
                value={filters.itemsEndDate}
                onChange={(e) => filters.setItemsEndDate(e.target.value)}
                className="min-h-[42px] sm:min-h-0 px-2.5 py-1.5 text-sm sm:text-xs font-mono bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
            <div className="min-w-[180px] flex-1 sm:flex-initial">
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Item / Produto</label>
              <select
                value={filters.selectedItemFilter}
                onChange={(e) => filters.setSelectedItemFilter(e.target.value)}
                className="w-full min-h-[42px] sm:min-h-0 px-2.5 py-1.5 text-sm sm:text-xs bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
              >
                <option value="all">Todos os itens ({filters.distinctProductNames.length})</option>
                {filters.distinctProductNames.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </div>
            {(filters.itemsStartDate || filters.itemsEndDate || filters.selectedItemFilter !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  filters.setItemsStartDate('');
                  filters.setItemsEndDate('');
                  filters.setSelectedItemFilter('all');
                }}
                className="min-h-[42px] sm:min-h-0 inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg"
              >
                <X className="w-3.5 h-3.5" />
                Limpar filtros
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-baseline justify-between xl:justify-end gap-x-3 gap-y-1 border-t xl:border-t-0 pt-2.5 xl:pt-0 border-slate-100">
            <span className="text-xs text-slate-500">Total de itens vendidos:</span>
            <span className="text-sm font-bold font-mono tabular-nums text-slate-900">
              {formatQuantityBR(filters.filteredItemsTotals.totalQuantity)}{' '}
              {filters.filteredItemsTotals.distinctUnits.length === 1
                ? filters.filteredItemsTotals.distinctUnits[0]
                : filters.filteredItemsTotals.totalQuantity === 1
                  ? 'item'
                  : 'itens'}
            </span>
            <span className="text-slate-300" aria-hidden="true">
              ·
            </span>
            <span className="text-base font-bold font-mono tabular-nums text-slate-900">
              {formatBRL(filters.filteredItemsTotals.totalCents)}
            </span>
          </div>
        </div>
      )}

      {/* Table Content */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {loading ? (
          <div className="divide-y divide-slate-100">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-12 px-4 flex items-center justify-between animate-pulse">
                <div className="h-4 w-56 bg-slate-100 rounded" />
                <div className="h-4 w-28 bg-slate-100 rounded" />
              </div>
            ))}
          </div>
        ) : filters.tab === 'items' ? (
          filters.filteredItems.length === 0 ? (
            <div className="py-14 px-6 text-center space-y-3">
              <p className="text-base font-medium text-slate-900">Nenhum item vendido registrado</p>
              <p className="text-sm text-slate-500 max-w-md mx-auto">
                Registre uma venda a prazo para acompanhar cada produto entregue e o valor pendente por cliente.
              </p>
              {canEdit && (
                <button
                  type="button"
                  onClick={() => onNewSale(filters.selectedCustomerId !== 'all' ? filters.selectedCustomerId : undefined)}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg"
                >
                  <Plus className="w-4 h-4" />
                  Registrar Venda a Prazo
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="md:hidden divide-y divide-slate-100">
                {filters.filteredItems.map((item) => {
                  const custSummary = filters.customerMap.get(item.customerId);
                  const isPastDue = item.dueDate < filters.todayIso && (custSummary?.balanceDueCents ?? 0) > 0;
                  const confirmKey = `item-${item.id}`;
                  return (
                    <div key={item.id} className="p-4 space-y-2.5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-900 truncate">{item.productNameSnapshot}</p>
                          <button
                            type="button"
                            onClick={() => filters.setSelectedCustomerId(item.customerId)}
                            className="text-xs font-medium text-slate-700 hover:underline text-left mt-0.5 truncate max-w-full block"
                          >
                            {custSummary?.customer.name ?? 'Cliente'}
                          </button>
                        </div>
                        <div className="text-right shrink-0">
                          <span className="text-base font-mono tabular-nums font-semibold text-slate-900">
                            {formatBRL(item.subtotalCents)}
                          </span>
                          <span className="block text-[11px] font-mono tabular-nums text-slate-500">
                            {item.quantity} {item.unitSnapshot} × {formatBRL(item.unitPriceCents)}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                        <span>Venda: {formatDateBR(item.saleDate)}</span>
                        <span className={isPastDue ? 'text-red-700 font-medium inline-flex items-center gap-1' : ''}>
                          {isPastDue && <AlertCircle className="w-3.5 h-3.5 shrink-0" />}
                          Venc.: {formatDateBR(item.dueDate)}
                        </span>
                      </div>

                      {canEdit && (
                        filters.confirmDeleteSaleId === confirmKey ? (
                          <div className="flex items-center gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => void filters.handleSafeDeleteSale(item.saleId)}
                              className="flex-1 min-h-[44px] px-3 py-2 text-xs font-medium text-white bg-red-700 rounded-lg"
                            >
                              Confirmar Exclusão da Venda
                            </button>
                            <button
                              type="button"
                              onClick={() => filters.setConfirmDeleteSaleId(null)}
                              className="min-h-[44px] px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg"
                            >
                              Voltar
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center justify-end gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => onEditSale(item.saleId)}
                              className="min-h-[44px] px-3 inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              Editar venda
                            </button>
                            <button
                              type="button"
                              onClick={() => filters.setConfirmDeleteSaleId(confirmKey)}
                              aria-label="Excluir venda"
                              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-slate-600 bg-white border border-slate-200 rounded-lg"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        )
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                      <th className="py-2.5 px-4">Data</th>
                      <th className="py-2.5 px-4">Cliente</th>
                      <th className="py-2.5 px-4">Produto Vendido</th>
                      <th className="py-2.5 px-4 text-right">Qtd</th>
                      <th className="py-2.5 px-4 text-right">Unitário</th>
                      <th className="py-2.5 px-4 text-right">Subtotal</th>
                      <th className="py-2.5 px-4">Vencimento</th>
                      {canEdit && <th className="py-2.5 px-4 text-right">Ações</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {filters.filteredItems.map((item) => {
                      const custSummary = filters.customerMap.get(item.customerId);
                      const isPastDue = item.dueDate < filters.todayIso && (custSummary?.balanceDueCents ?? 0) > 0;
                      const confirmKey = `item-${item.id}`;
                      return (
                        <tr key={item.id} className="hover:bg-slate-50 transition-colors">
                          <td className="py-2.5 px-4 font-mono text-xs text-slate-500 whitespace-nowrap">
                            {formatDateBR(item.saleDate)}
                          </td>
                          <td className="py-2.5 px-4">
                            <button
                              type="button"
                              onClick={() => filters.setSelectedCustomerId(item.customerId)}
                              className="font-medium text-slate-900 hover:underline text-left"
                            >
                              {custSummary?.customer.name ?? 'Cliente'}
                            </button>
                          </td>
                          <td className="py-2.5 px-4 text-slate-800">{item.productNameSnapshot}</td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                            {item.quantity} {item.unitSnapshot}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-600">
                            {formatBRL(item.unitPriceCents)}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums font-medium text-slate-900">
                            {formatBRL(item.subtotalCents)}
                          </td>
                          <td className="py-2.5 px-4 font-mono text-xs whitespace-nowrap">
                            <span className={isPastDue ? 'text-red-700 font-medium inline-flex items-center gap-1' : 'text-slate-500'}>
                              {isPastDue && <AlertCircle className="w-3.5 h-3.5 shrink-0" />}
                              {formatDateBR(item.dueDate)}
                            </span>
                          </td>
                          {canEdit && (
                            <td className="py-2.5 px-4 text-right whitespace-nowrap">
                              {filters.confirmDeleteSaleId === confirmKey ? (
                                <div className="inline-flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => void filters.handleSafeDeleteSale(item.saleId)}
                                    className="text-xs font-medium text-red-700 hover:underline"
                                  >
                                    Excluir venda
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => filters.setConfirmDeleteSaleId(null)}
                                    className="text-xs text-slate-500 hover:text-slate-800"
                                  >
                                    Voltar
                                  </button>
                                </div>
                              ) : (
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => onEditSale(item.saleId)}
                                    title="Editar venda"
                                    aria-label="Editar venda"
                                    className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md"
                                  >
                                    <Pencil className="w-4 h-4" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => filters.setConfirmDeleteSaleId(confirmKey)}
                                    title="Excluir venda inteira"
                                    aria-label="Excluir venda"
                                    className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-md"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
                              )}
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )
        ) : filters.tab === 'sales' ? (
          filters.filteredSales.length === 0 ? (
            <div className="py-12 px-6 text-center text-sm text-slate-500">Nenhuma venda encontrada.</div>
          ) : (
            <>
              <div className="md:hidden divide-y divide-slate-100">
                {filters.filteredSales.map((sale) => (
                  <div key={sale.id} className={`p-4 space-y-2.5 ${sale.status === 'cancelled' ? 'opacity-60' : ''}`}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900 truncate">{sale.customerNameSnapshot}</p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {sale.itemCount} {sale.itemCount === 1 ? 'item' : 'itens'} · {sale.status === 'cancelled' ? 'Cancelada' : 'Ativa'}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="text-base font-mono tabular-nums font-semibold text-slate-900">
                          {formatBRL(sale.totalCents)}
                        </span>
                        {(sale.discountCents ?? 0) > 0 && (
                          <span className="block text-[11px] font-mono tabular-nums text-emerald-700">
                            Desc.: -{formatBRL(sale.discountCents!)}
                          </span>
                        )}
                      </div>
                    </div>

                    {sale.notes && <p className="text-xs text-slate-500">{sale.notes}</p>}

                    <div className="flex items-center justify-between text-xs font-mono text-slate-500">
                      <span>Venda: {formatDateBR(sale.saleDate)}</span>
                      <span>Venc.: {formatDateBR(sale.dueDate)}</span>
                    </div>

                    {canEdit && (
                      filters.confirmDeleteSaleId === sale.id ? (
                        <div className="flex items-center gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => void filters.handleSafeDeleteSale(sale.id)}
                            className="flex-1 min-h-[44px] px-3 py-2 text-xs font-medium text-white bg-red-700 rounded-lg"
                          >
                            Confirmar Exclusão
                          </button>
                          <button
                            type="button"
                            onClick={() => filters.setConfirmDeleteSaleId(null)}
                            className="min-h-[44px] px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg"
                          >
                            Voltar
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center justify-end gap-2 pt-1">
                          {sale.status !== 'cancelled' && (
                            <>
                              <button
                                type="button"
                                onClick={() => onEditSale(sale.id)}
                                className="min-h-[44px] px-3 inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                                Editar
                              </button>
                              <button
                                type="button"
                                onClick={() => void filters.handleSafeCancelSale(sale.id)}
                                aria-label="Cancelar venda"
                                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-amber-700 bg-amber-50 border border-amber-200 rounded-lg"
                              >
                                <Ban className="w-4 h-4" />
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => filters.setConfirmDeleteSaleId(sale.id)}
                            aria-label="Excluir venda"
                            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-slate-600 bg-white border border-slate-200 rounded-lg"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      )
                    )}
                  </div>
                ))}
              </div>

              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                      <th className="py-2.5 px-4">Data</th>
                      <th className="py-2.5 px-4">Cliente</th>
                      <th className="py-2.5 px-4">Itens / Observação</th>
                      <th className="py-2.5 px-4">Vencimento</th>
                      <th className="py-2.5 px-4">Status</th>
                      <th className="py-2.5 px-4 text-right">Total</th>
                      {canEdit && <th className="py-2.5 px-4 text-right">Ações</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {filters.filteredSales.map((sale) => (
                      <tr
                        key={sale.id}
                        className={`hover:bg-slate-50 transition-colors ${sale.status === 'cancelled' ? 'opacity-50' : ''}`}
                      >
                        <td className="py-2.5 px-4 font-mono text-xs text-slate-500 whitespace-nowrap">
                          {formatDateBR(sale.saleDate)}
                        </td>
                        <td className="py-2.5 px-4 font-medium text-slate-900">{sale.customerNameSnapshot}</td>
                        <td className="py-2.5 px-4 text-slate-600">
                          <div>{sale.itemCount} {sale.itemCount === 1 ? 'item' : 'itens'}</div>
                          {sale.notes && <div className="text-xs text-slate-400 truncate max-w-xs">{sale.notes}</div>}
                        </td>
                        <td className="py-2.5 px-4 font-mono text-xs text-slate-500 whitespace-nowrap">
                          {formatDateBR(sale.dueDate)}
                        </td>
                        <td className="py-2.5 px-4 text-xs font-medium">
                          {sale.status === 'cancelled' ? (
                            <span className="text-slate-500">Cancelada</span>
                          ) : (
                            <span className="text-slate-900">Ativa</span>
                          )}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                          <div>{formatBRL(sale.totalCents)}</div>
                          {(sale.discountCents ?? 0) > 0 && (
                            <div className="text-[11px] font-normal text-emerald-700">
                              Desc.: -{formatBRL(sale.discountCents!)}
                            </div>
                          )}
                        </td>
                        {canEdit && (
                          <td className="py-2.5 px-4 text-right">
                            {filters.confirmDeleteSaleId === sale.id ? (
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => void filters.handleSafeDeleteSale(sale.id)}
                                  className="text-xs font-medium text-red-700 hover:underline"
                                >
                                  Excluir
                                </button>
                                <button
                                  type="button"
                                  onClick={() => filters.setConfirmDeleteSaleId(null)}
                                  className="text-xs text-slate-500 hover:text-slate-800"
                                >
                                  Voltar
                                </button>
                              </div>
                            ) : (
                              <div className="inline-flex items-center gap-1">
                                {sale.status !== 'cancelled' && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => onEditSale(sale.id)}
                                      title="Editar venda"
                                      aria-label="Editar venda"
                                      className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md"
                                    >
                                      <Pencil className="w-4 h-4" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => void filters.handleSafeCancelSale(sale.id)}
                                      title="Cancelar venda (mantém histórico sem cobrar)"
                                      aria-label="Cancelar venda"
                                      className="p-1.5 text-slate-500 hover:text-amber-700 hover:bg-amber-50 rounded-md"
                                    >
                                      <Ban className="w-4 h-4" />
                                    </button>
                                  </>
                                )}
                                <button
                                  type="button"
                                  onClick={() => filters.setConfirmDeleteSaleId(sale.id)}
                                  title="Excluir registro de venda"
                                  aria-label="Excluir venda"
                                  className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-md"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            )}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )
        ) : filters.filteredPayments.length === 0 ? (
          <div className="py-12 px-6 text-center text-sm text-slate-500">Nenhum pagamento registrado.</div>
        ) : (
          <>
            <div className="md:hidden divide-y divide-slate-100">
              {filters.filteredPayments.map((payment) => {
                const custName = filters.customerMap.get(payment.customerId)?.customer.name ?? 'Cliente';
                return (
                  <div key={payment.id} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900 truncate">{custName}</p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {formatDateBR(payment.paymentDate)} · {getPaymentMethodLabel(payment.method, paymentMethods)}
                        </p>
                      </div>
                      <span className="text-base font-mono tabular-nums font-semibold text-emerald-700 shrink-0">
                        {formatBRL(payment.amountCents)}
                      </span>
                    </div>
                    {payment.notes && <p className="text-xs text-slate-500">{payment.notes}</p>}
                    {canEdit && (
                      filters.confirmDeletePaymentId === payment.id ? (
                        <div className="flex items-center gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => void filters.handleSafeDeletePayment(payment.id)}
                            className="flex-1 min-h-[44px] px-3 py-2 text-xs font-medium text-white bg-red-700 rounded-lg"
                          >
                            Confirmar Estorno
                          </button>
                          <button
                            type="button"
                            onClick={() => filters.setConfirmDeletePaymentId(null)}
                            className="min-h-[44px] px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg"
                          >
                            Voltar
                          </button>
                        </div>
                      ) : (
                        <div className="flex justify-end pt-1">
                          <button
                            type="button"
                            onClick={() => filters.setConfirmDeletePaymentId(payment.id)}
                            className="min-h-[44px] px-3 inline-flex items-center gap-1.5 text-xs font-medium text-red-700 bg-white border border-slate-200 rounded-lg"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Estornar
                          </button>
                        </div>
                      )
                    )}
                  </div>
                );
              })}
            </div>

            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                    <th className="py-2.5 px-4">Data</th>
                    <th className="py-2.5 px-4">Cliente</th>
                    <th className="py-2.5 px-4">Forma</th>
                    <th className="py-2.5 px-4">Observação</th>
                    <th className="py-2.5 px-4 text-right">Valor</th>
                    {canEdit && <th className="py-2.5 px-4 text-right">Ações</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filters.filteredPayments.map((payment) => {
                    const custName = filters.customerMap.get(payment.customerId)?.customer.name ?? 'Cliente';
                    return (
                      <tr key={payment.id} className="hover:bg-slate-50 transition-colors">
                        <td className="py-2.5 px-4 font-mono text-xs text-slate-500 whitespace-nowrap">
                          {formatDateBR(payment.paymentDate)}
                        </td>
                        <td className="py-2.5 px-4 font-medium text-slate-900">{custName}</td>
                        <td className="py-2.5 px-4 text-slate-700">{getPaymentMethodLabel(payment.method, paymentMethods)}</td>
                        <td className="py-2.5 px-4 text-slate-500">{payment.notes || '—'}</td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-emerald-700">
                          {formatBRL(payment.amountCents)}
                        </td>
                        {canEdit && (
                          <td className="py-2.5 px-4 text-right">
                            {filters.confirmDeletePaymentId === payment.id ? (
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => void filters.handleSafeDeletePayment(payment.id)}
                                  className="text-xs font-medium text-red-700 hover:underline"
                                >
                                  Excluir
                                </button>
                                <button
                                  type="button"
                                  onClick={() => filters.setConfirmDeletePaymentId(null)}
                                  className="text-xs text-slate-500 hover:text-slate-800"
                                >
                                  Voltar
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => filters.setConfirmDeletePaymentId(payment.id)}
                                title="Estornar / excluir pagamento"
                                className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-md"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
