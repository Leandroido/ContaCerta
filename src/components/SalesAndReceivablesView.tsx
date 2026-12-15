import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Ban,
  FileSpreadsheet,
  Pencil,
  Plus,
  Search,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { formatBRL, formatDateBR, getPaymentMethodLabel, getTodayISODate } from '@/src/lib/ledger';
import {
  formatQuantityBR,
  getPeriodRangeForPreset,
  isDateInPeriod,
  summarizePeriodProfit,
  summarizeSalesTotals,
  summarizeSoldItemsTotals,
  type PeriodPreset,
} from '@/src/lib/salesAnalytics';
import { SalesAnalyticsCharts } from '@/src/components/SalesAnalyticsCharts';
import type {
  CustomerBalanceSummary,
  Payment,
  Product,
  Sale,
  SaleItem,
  WorkspacePaymentMethod,
} from '@/src/types/ledger';

interface SalesAndReceivablesViewProps {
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
}

/**
 * Tela de acompanhamento de Vendas, Itens Vendidos, Pagamentos e Valores a Receber.
 * Inclui seletor de cliente com busca integrada (nome, telefone ou CPF/CNPJ), gráficos analíticos,
 * apuração de lucro no período e filtros de data por aba.
 */
export function SalesAndReceivablesView({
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
}: SalesAndReceivablesViewProps) {
  const initialRange = useMemo(() => getPeriodRangeForPreset('current_month', getTodayISODate()), []);
  const [periodPreset, setPeriodPreset] = useState<PeriodPreset>('current_month');
  const [periodStartDate, setPeriodStartDate] = useState<string>(initialRange.startDate);
  const [periodEndDate, setPeriodEndDate] = useState<string>(initialRange.endDate);

  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('all');
  const [customerFilterQuery, setCustomerFilterQuery] = useState('');
  const [customerFilterDropdownOpen, setCustomerFilterDropdownOpen] = useState(false);

  const filteredCustomerBalancesForFilter = useMemo(() => {
    const q = customerFilterQuery.trim().toLowerCase();
    if (!q) return balances;
    return balances.filter((b) => {
      const name = b.customer.name.toLowerCase();
      const phone = b.customer.phone.toLowerCase();
      const doc = b.customer.document.toLowerCase();
      return name.includes(q) || phone.includes(q) || doc.includes(q);
    });
  }, [balances, customerFilterQuery]);

  const customerMap = useMemo(() => {
    const map = new Map<string, CustomerBalanceSummary>();
    for (const b of balances) {
      map.set(b.customer.id, b);
    }
    return map;
  }, [balances]);

  const selectedCustomerSummaryForFilter = useMemo(() => {
    if (selectedCustomerId === 'all') return null;
    return customerMap.get(selectedCustomerId) ?? null;
  }, [selectedCustomerId, customerMap]);
  const [tab, setTab] = useState<'items' | 'sales' | 'payments'>('sales');
  const [search, setSearch] = useState('');
  const [salesStartDate, setSalesStartDate] = useState('');
  const [salesEndDate, setSalesEndDate] = useState('');
  const [itemsStartDate, setItemsStartDate] = useState('');
  const [itemsEndDate, setItemsEndDate] = useState('');
  const [selectedItemFilter, setSelectedItemFilter] = useState<string>('all');
  const [confirmDeleteSaleId, setConfirmDeleteSaleId] = useState<string | null>(null);
  const [confirmDeletePaymentId, setConfirmDeletePaymentId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  async function handleSafeDeleteSale(saleId: string) {
    setActionError(null);
    try {
      await onDeleteSale(saleId);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Erro ao excluir venda.');
    } finally {
      setConfirmDeleteSaleId(null);
    }
  }

  async function handleSafeCancelSale(saleId: string) {
    setActionError(null);
    try {
      await onCancelSale(saleId);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Erro ao cancelar venda.');
    }
  }

  async function handleSafeDeletePayment(paymentId: string) {
    setActionError(null);
    try {
      await onDeletePayment(paymentId);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Erro ao estornar pagamento.');
    } finally {
      setConfirmDeletePaymentId(null);
    }
  }

  const todayIso = getTodayISODate();
  const effectivePeriodStart = periodStartDate || initialRange.startDate;
  const effectivePeriodEnd = periodEndDate || initialRange.endDate;

  function handleSelectPeriodPreset(nextPreset: Exclude<PeriodPreset, 'custom'>) {
    const range = getPeriodRangeForPreset(nextPreset, todayIso);
    setPeriodPreset(nextPreset);
    setPeriodStartDate(range.startDate);
    setPeriodEndDate(range.endDate);
  }

  function handleCustomPeriodDateChange(field: 'start' | 'end', value: string) {
    setPeriodPreset('custom');
    if (field === 'start') {
      setPeriodStartDate(value);
      if (periodEndDate && value && value > periodEndDate) {
        setPeriodEndDate(value);
      }
    } else {
      setPeriodEndDate(value);
      if (periodStartDate && value && value < periodStartDate) {
        setPeriodStartDate(value);
      }
    }
  }



  const saleMap = useMemo(() => {
    const map = new Map<string, Sale>();
    for (const s of sales) {
      map.set(s.id, s);
    }
    return map;
  }, [sales]);

  const distinctProductNames = useMemo(() => {
    const names = new Set<string>();
    for (const item of saleItems) {
      const parentSale = saleMap.get(item.saleId);
      if (parentSale?.status === 'cancelled') continue;
      const trimmed = item.productNameSnapshot.trim();
      if (trimmed) names.add(trimmed);
    }
    return Array.from(names).sort((a, b) => a.localeCompare(b, 'pt-BR', { sensitivity: 'base' }));
  }, [saleItems, saleMap]);

  const activeCustomerSummary = selectedCustomerId !== 'all' ? customerMap.get(selectedCustomerId) ?? null : null;

  const consolidatedTotals = useMemo(() => {
    if (activeCustomerSummary) {
      return {
        due: Math.max(0, activeCustomerSummary.balanceDueCents),
        overdue: activeCustomerSummary.overdueCents,
      };
    }
    return balances.reduce(
      (acc, b) => ({
        due: acc.due + Math.max(0, b.balanceDueCents),
        overdue: acc.overdue + b.overdueCents,
      }),
      { due: 0, overdue: 0 }
    );
  }, [activeCustomerSummary, balances]);

  const periodProfit = useMemo(
    () =>
      summarizePeriodProfit(
        sales,
        saleItems,
        products,
        effectivePeriodStart,
        effectivePeriodEnd,
        selectedCustomerId
      ),
    [sales, saleItems, products, effectivePeriodStart, effectivePeriodEnd, selectedCustomerId]
  );

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return saleItems.filter((item) => {
      if (selectedCustomerId !== 'all' && item.customerId !== selectedCustomerId) return false;
      const parentSale = saleMap.get(item.saleId);
      if (parentSale?.status === 'cancelled') return false;
      if ((itemsStartDate || itemsEndDate) && !isDateInPeriod(item.saleDate, itemsStartDate || undefined, itemsEndDate || undefined)) {
        return false;
      }
      if (selectedItemFilter !== 'all' && item.productNameSnapshot.trim() !== selectedItemFilter) {
        return false;
      }
      if (q) {
        const custName = customerMap.get(item.customerId)?.customer.name.toLowerCase() ?? '';
        if (!item.productNameSnapshot.toLowerCase().includes(q) && !custName.includes(q)) return false;
      }
      return true;
    });
  }, [saleItems, selectedCustomerId, search, saleMap, customerMap, itemsStartDate, itemsEndDate, selectedItemFilter]);

  const filteredSales = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sales.filter((sale) => {
      if (selectedCustomerId !== 'all' && sale.customerId !== selectedCustomerId) return false;
      if ((salesStartDate || salesEndDate) && !isDateInPeriod(sale.saleDate, salesStartDate || undefined, salesEndDate || undefined)) {
        return false;
      }
      if (q) {
        if (!sale.customerNameSnapshot.toLowerCase().includes(q) && !sale.notes.toLowerCase().includes(q)) {
          return false;
        }
      }
      return true;
    });
  }, [sales, selectedCustomerId, search, salesStartDate, salesEndDate]);

  const filteredPayments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return payments.filter((p) => {
      if (selectedCustomerId !== 'all' && p.customerId !== selectedCustomerId) return false;
      if (q) {
        const custName = customerMap.get(p.customerId)?.customer.name.toLowerCase() ?? '';
        if (!custName.includes(q) && !p.notes.toLowerCase().includes(q)) return false;
      }
      return true;
    });
  }, [payments, selectedCustomerId, search, customerMap]);

  const filteredSalesTotals = useMemo(() => summarizeSalesTotals(filteredSales), [filteredSales]);
  const filteredItemsTotals = useMemo(() => summarizeSoldItemsTotals(filteredItems), [filteredItems]);

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div
        className={
          selectedCustomerId === 'all'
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
          {selectedCustomerId !== 'all' && (
            <button
              type="button"
              onClick={() => onOpenReport(selectedCustomerId)}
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
                onClick={() => onRecordPayment(selectedCustomerId !== 'all' ? selectedCustomerId : undefined)}
                disabled={balances.length === 0}
                className="hidden md:inline-flex flex-1 sm:flex-none min-h-[44px] sm:min-h-0 items-center justify-center gap-2 px-3.5 py-2 text-sm font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 rounded-lg transition-colors whitespace-nowrap disabled:opacity-50"
              >
                <Wallet className="w-4 h-4" />
                Registrar Pagamento
              </button>
              <button
                type="button"
                onClick={() => onNewSale(selectedCustomerId !== 'all' ? selectedCustomerId : undefined)}
                className="hidden md:inline-flex w-full sm:w-auto min-h-[44px] sm:min-h-0 items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                Nova Venda
              </button>
            </>
          )}
        </div>
      </div>

      {actionError && (
        <div className="p-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg flex items-center justify-between gap-2">
          <span>{actionError}</span>
          <button
            type="button"
            onClick={() => setActionError(null)}
            aria-label="Fechar aviso"
            className="text-red-700 hover:text-red-900 p-1"
          >
            <X className="w-4 h-4" />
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
                  customerFilterDropdownOpen
                    ? customerFilterQuery
                    : selectedCustomerSummaryForFilter
                      ? selectedCustomerSummaryForFilter.customer.name
                      : ''
                }
                onClick={() => {
                  setCustomerFilterDropdownOpen(true);
                  setCustomerFilterQuery('');
                }}
                onFocus={() => {
                  setCustomerFilterDropdownOpen(true);
                  setCustomerFilterQuery('');
                }}
                onBlur={() => {
                  setTimeout(() => setCustomerFilterDropdownOpen(false), 200);
                }}
                onChange={(e) => {
                  setCustomerFilterQuery(e.target.value);
                  setCustomerFilterDropdownOpen(true);
                }}
                placeholder={`Todos os clientes (${balances.length})...`}
                aria-label="Buscar cliente para filtro"
                className="w-full min-h-[44px] sm:min-h-0 pl-9 pr-9 py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
              {(selectedCustomerId !== 'all' || customerFilterQuery) && (
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    setSelectedCustomerId('all');
                    setCustomerFilterQuery('');
                    setCustomerFilterDropdownOpen(false);
                  }}
                  aria-label="Limpar filtro de cliente"
                  className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[40px] min-w-[40px] flex items-center justify-center text-slate-400 hover:text-slate-700 rounded"
                >
                  <X className="w-4 h-4" />
                </button>
              )}

              {customerFilterDropdownOpen && (
                <div className="absolute z-20 left-0 right-0 mt-1 bg-white border border-slate-200 rounded-lg shadow-lg max-h-60 overflow-y-auto divide-y divide-slate-100">
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      setSelectedCustomerId('all');
                      setCustomerFilterQuery('');
                      setCustomerFilterDropdownOpen(false);
                    }}
                    className={`w-full min-h-[44px] px-3 py-2 text-left text-sm flex items-center justify-between gap-3 transition-colors ${
                      selectedCustomerId === 'all' ? 'bg-slate-100 font-medium text-slate-900' : 'hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <span>Todos os clientes ({balances.length})</span>
                  </button>
                  {filteredCustomerBalancesForFilter.length === 0 ? (
                    <div className="px-3 py-3 text-xs text-slate-500">
                      Nenhum cliente encontrado para "{customerFilterQuery}".
                    </div>
                  ) : (
                    filteredCustomerBalancesForFilter.map((b) => {
                      const isSelected = b.customer.id === selectedCustomerId;
                      return (
                        <button
                          key={b.customer.id}
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => {
                            setSelectedCustomerId(b.customer.id);
                            setCustomerFilterQuery('');
                            setCustomerFilterDropdownOpen(false);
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
                {formatBRL(consolidatedTotals.due)}
              </span>
            </div>
            <div>
              <span className="block text-xs text-slate-500">Lucro no Período</span>
              <span
                className={`text-base sm:text-lg font-bold font-mono tabular-nums ${
                  periodProfit.profitCents > 0
                    ? 'text-emerald-700'
                    : periodProfit.profitCents < 0
                      ? 'text-red-700'
                      : 'text-slate-900'
                }`}
              >
                {formatBRL(periodProfit.profitCents)}
              </span>
              <span className="block text-[11px] text-slate-500 leading-tight mt-0.5">
                {formatDateBR(effectivePeriodStart).slice(0, 5)}–{formatDateBR(effectivePeriodEnd).slice(0, 5)}
                {periodProfit.marginPercent !== null
                  ? ` · ${periodProfit.marginPercent.toFixed(1).replace('.', ',')}%`
                  : ''}
              </span>
              {periodProfit.uncostedItemsCount > 0 && (
                <span className="block text-[10px] text-amber-700 leading-tight mt-0.5">
                  {periodProfit.uncostedItemsCount}{' '}
                  {periodProfit.uncostedItemsCount === 1 ? 'item sem custo' : 'itens sem custo'}
                </span>
              )}
            </div>
            <div className="col-span-2 sm:col-span-1">
              <span className="block text-xs text-slate-500">Total em Atraso</span>
              <span
                className={`text-base sm:text-lg font-bold font-mono tabular-nums ${
                  consolidatedTotals.overdue > 0 ? 'text-red-700' : 'text-slate-500'
                }`}
              >
                {formatBRL(consolidatedTotals.overdue)}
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
          selectedCustomerId={selectedCustomerId}
          preset={periodPreset}
          startDate={effectivePeriodStart}
          endDate={effectivePeriodEnd}
          onSelectPreset={handleSelectPeriodPreset}
          onCustomDateChange={handleCustomPeriodDateChange}
        />
      )}

      {/* Controls: Search + Sub-view Tabs */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar produto, cliente ou observação..."
            className="w-full min-h-[44px] sm:min-h-0 pl-9 pr-3 py-2 text-base sm:text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
          <button
            type="button"
            onClick={() => setTab('sales')}
            className={`flex-1 sm:flex-none min-h-[40px] sm:min-h-0 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              tab === 'sales' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Vendas ({filteredSales.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('items')}
            className={`flex-1 sm:flex-none min-h-[40px] sm:min-h-0 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              tab === 'items' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Itens ({filteredItems.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('payments')}
            className={`flex-1 sm:flex-none min-h-[40px] sm:min-h-0 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              tab === 'payments' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Pagamentos ({filteredPayments.length})
          </button>
        </div>
      </div>

      {/* Sub-view Period / Item Filters + Totals */}
      {tab === 'sales' && (
        <div className="bg-white border border-slate-200 rounded-xl px-4 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-end gap-2.5">
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">De</label>
              <input
                type="date"
                value={salesStartDate}
                onChange={(e) => setSalesStartDate(e.target.value)}
                className="min-h-[42px] sm:min-h-0 px-2.5 py-1.5 text-sm sm:text-xs font-mono bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Até</label>
              <input
                type="date"
                value={salesEndDate}
                onChange={(e) => setSalesEndDate(e.target.value)}
                className="min-h-[42px] sm:min-h-0 px-2.5 py-1.5 text-sm sm:text-xs font-mono bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
            {(salesStartDate || salesEndDate) && (
              <button
                type="button"
                onClick={() => {
                  setSalesStartDate('');
                  setSalesEndDate('');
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
              Total de vendas ({filteredSalesTotals.activeCount}{' '}
              {filteredSalesTotals.activeCount === 1 ? 'venda' : 'vendas'}):
            </span>
            <span className="text-base font-bold font-mono tabular-nums text-slate-900">
              {formatBRL(filteredSalesTotals.totalCents)}
            </span>
          </div>
        </div>
      )}

      {tab === 'items' && (
        <div className="bg-white border border-slate-200 rounded-xl px-4 py-3.5 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="flex flex-wrap items-end gap-2.5">
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">De</label>
              <input
                type="date"
                value={itemsStartDate}
                onChange={(e) => setItemsStartDate(e.target.value)}
                className="min-h-[42px] sm:min-h-0 px-2.5 py-1.5 text-sm sm:text-xs font-mono bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Até</label>
              <input
                type="date"
                value={itemsEndDate}
                onChange={(e) => setItemsEndDate(e.target.value)}
                className="min-h-[42px] sm:min-h-0 px-2.5 py-1.5 text-sm sm:text-xs font-mono bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
            <div className="min-w-[180px] flex-1 sm:flex-initial">
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Item / Produto</label>
              <select
                value={selectedItemFilter}
                onChange={(e) => setSelectedItemFilter(e.target.value)}
                className="w-full min-h-[42px] sm:min-h-0 px-2.5 py-1.5 text-sm sm:text-xs bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
              >
                <option value="all">Todos os itens ({distinctProductNames.length})</option>
                {distinctProductNames.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </div>
            {(itemsStartDate || itemsEndDate || selectedItemFilter !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setItemsStartDate('');
                  setItemsEndDate('');
                  setSelectedItemFilter('all');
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
              {formatQuantityBR(filteredItemsTotals.totalQuantity)}{' '}
              {filteredItemsTotals.distinctUnits.length === 1
                ? filteredItemsTotals.distinctUnits[0]
                : filteredItemsTotals.totalQuantity === 1
                  ? 'item'
                  : 'itens'}
            </span>
            <span className="text-slate-300" aria-hidden="true">
              ·
            </span>
            <span className="text-base font-bold font-mono tabular-nums text-slate-900">
              {formatBRL(filteredItemsTotals.totalCents)}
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
        ) : tab === 'items' ? (
          filteredItems.length === 0 ? (
            <div className="py-14 px-6 text-center space-y-3">
              <p className="text-base font-medium text-slate-900">Nenhum item vendido registrado</p>
              <p className="text-sm text-slate-500 max-w-md mx-auto">
                Registre uma venda a prazo para acompanhar cada produto entregue e o valor pendente por cliente.
              </p>
              {canEdit && (
                <button
                  type="button"
                  onClick={() => onNewSale(selectedCustomerId !== 'all' ? selectedCustomerId : undefined)}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg"
                >
                  <Plus className="w-4 h-4" />
                  Registrar Venda a Prazo
                </button>
              )}
            </div>
          ) : (
            <>
              {/* Mobile Items Cards */}
              <div className="md:hidden divide-y divide-slate-100">
                {filteredItems.map((item) => {
                  const custSummary = customerMap.get(item.customerId);
                  const isPastDue = item.dueDate < todayIso && (custSummary?.balanceDueCents ?? 0) > 0;
                  const confirmKey = `item-${item.id}`;
                  return (
                    <div key={item.id} className="p-4 space-y-2.5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-900 truncate">{item.productNameSnapshot}</p>
                          <button
                            type="button"
                            onClick={() => setSelectedCustomerId(item.customerId)}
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
                        confirmDeleteSaleId === confirmKey ? (
                          <div className="flex items-center gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => void handleSafeDeleteSale(item.saleId)}
                              className="flex-1 min-h-[44px] px-3 py-2 text-xs font-medium text-white bg-red-700 rounded-lg"
                            >
                              Confirmar Exclusão da Venda
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteSaleId(null)}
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
                              onClick={() => setConfirmDeleteSaleId(confirmKey)}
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

              {/* Desktop Items Table */}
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
                    {filteredItems.map((item) => {
                      const custSummary = customerMap.get(item.customerId);
                      const isPastDue = item.dueDate < todayIso && (custSummary?.balanceDueCents ?? 0) > 0;
                      const confirmKey = `item-${item.id}`;
                      return (
                        <tr key={item.id} className="hover:bg-slate-50 transition-colors">
                          <td className="py-2.5 px-4 font-mono text-xs text-slate-500 whitespace-nowrap">
                            {formatDateBR(item.saleDate)}
                          </td>
                          <td className="py-2.5 px-4">
                            <button
                              type="button"
                              onClick={() => setSelectedCustomerId(item.customerId)}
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
                              {confirmDeleteSaleId === confirmKey ? (
                                <div className="inline-flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => void handleSafeDeleteSale(item.saleId)}
                                    className="text-xs font-medium text-red-700 hover:underline"
                                  >
                                    Excluir venda
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteSaleId(null)}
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
                                    onClick={() => setConfirmDeleteSaleId(confirmKey)}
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
        ) : tab === 'sales' ? (
          filteredSales.length === 0 ? (
            <div className="py-12 px-6 text-center text-sm text-slate-500">Nenhuma venda encontrada.</div>
          ) : (
            <>
              {/* Mobile Sales Cards */}
              <div className="md:hidden divide-y divide-slate-100">
                {filteredSales.map((sale) => (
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
                      confirmDeleteSaleId === sale.id ? (
                        <div className="flex items-center gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => void handleSafeDeleteSale(sale.id)}
                            className="flex-1 min-h-[44px] px-3 py-2 text-xs font-medium text-white bg-red-700 rounded-lg"
                          >
                            Confirmar Exclusão
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteSaleId(null)}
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
                                onClick={() => void handleSafeCancelSale(sale.id)}
                                aria-label="Cancelar venda"
                                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-amber-700 bg-amber-50 border border-amber-200 rounded-lg"
                              >
                                <Ban className="w-4 h-4" />
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteSaleId(sale.id)}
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

              {/* Desktop Sales Table */}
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
                    {filteredSales.map((sale) => (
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
                            {confirmDeleteSaleId === sale.id ? (
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => void handleSafeDeleteSale(sale.id)}
                                  className="text-xs font-medium text-red-700 hover:underline"
                                >
                                  Excluir
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteSaleId(null)}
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
                                      onClick={() => void handleSafeCancelSale(sale.id)}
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
                                  onClick={() => setConfirmDeleteSaleId(sale.id)}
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
        ) : filteredPayments.length === 0 ? (
          <div className="py-12 px-6 text-center text-sm text-slate-500">Nenhum pagamento registrado.</div>
        ) : (
          <>
            {/* Mobile Payments Cards */}
            <div className="md:hidden divide-y divide-slate-100">
              {filteredPayments.map((payment) => {
                const custName = customerMap.get(payment.customerId)?.customer.name ?? 'Cliente';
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
                      confirmDeletePaymentId === payment.id ? (
                        <div className="flex items-center gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => void handleSafeDeletePayment(payment.id)}
                            className="flex-1 min-h-[44px] px-3 py-2 text-xs font-medium text-white bg-red-700 rounded-lg"
                          >
                            Confirmar Estorno
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeletePaymentId(null)}
                            className="min-h-[44px] px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg"
                          >
                            Voltar
                          </button>
                        </div>
                      ) : (
                        <div className="flex justify-end pt-1">
                          <button
                            type="button"
                            onClick={() => setConfirmDeletePaymentId(payment.id)}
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

            {/* Desktop Payments Table */}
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
                  {filteredPayments.map((payment) => {
                    const custName = customerMap.get(payment.customerId)?.customer.name ?? 'Cliente';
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
                            {confirmDeletePaymentId === payment.id ? (
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => void handleSafeDeletePayment(payment.id)}
                                  className="text-xs font-medium text-red-700 hover:underline"
                                >
                                  Excluir
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeletePaymentId(null)}
                                  className="text-xs text-slate-500 hover:text-slate-800"
                                >
                                  Voltar
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeletePaymentId(payment.id)}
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
