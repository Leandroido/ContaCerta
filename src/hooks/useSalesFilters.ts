import { useCallback, useMemo, useState } from 'react';
import { usePersistOnHide } from '@/src/hooks/usePersistOnHide';
import { useSalesRowActions } from '@/src/hooks/useSalesRowActions';
import { getTodayISODate } from '@/src/utils/ledger';
import {
  getPeriodRangeForPreset,
  summarizePeriodProfit,
  summarizeSalesTotals,
  summarizeSoldItemsTotals,
  type PeriodPreset,
} from '@/src/utils/salesAnalytics';
import {
  collectDistinctSoldProductNames,
  computeConsolidatedBalanceTotals,
  filterCustomerBalancesForSalesQuery,
  filterPaymentsList,
  filterSalesList,
  filterSoldItems,
} from '@/src/utils/sales/salesFilterHelpers';
import type { CustomerBalanceSummary, Payment, Product, Sale, SaleItem } from '@/src/types/ledger';

interface UseSalesFiltersOptions {
  balances: CustomerBalanceSummary[];
  products: Product[];
  sales: Sale[];
  saleItems: SaleItem[];
  payments: Payment[];
  onCancelSale: (saleId: string) => Promise<void>;
  onDeleteSale: (saleId: string) => Promise<void>;
  onDeletePayment: (paymentId: string) => Promise<void>;
}

/**
 * Gerencia filtros de período, cliente, abas, persistência em segundo plano e ações da tela de Vendas.
 */
export function useSalesFilters({
  balances, products, sales, saleItems, payments, onCancelSale, onDeleteSale, onDeletePayment,
}: UseSalesFiltersOptions) {
  const initialRange = useMemo(() => getPeriodRangeForPreset('current_month', getTodayISODate()), []);
  const [periodPreset, setPeriodPreset] = useState<PeriodPreset>('current_month');
  const [periodStartDate, setPeriodStartDate] = useState<string>(initialRange.startDate);
  const [periodEndDate, setPeriodEndDate] = useState<string>(initialRange.endDate);
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('all');
  const [customerFilterQuery, setCustomerFilterQuery] = useState('');
  const [customerFilterDropdownOpen, setCustomerFilterDropdownOpen] = useState(false);
  const [tab, setTab] = useState<'items' | 'sales' | 'payments'>('sales');
  const [search, setSearch] = useState('');
  const [salesStartDate, setSalesStartDate] = useState('');
  const [salesEndDate, setSalesEndDate] = useState('');
  const [itemsStartDate, setItemsStartDate] = useState('');
  const [itemsEndDate, setItemsEndDate] = useState('');
  const [selectedItemFilter, setSelectedItemFilter] = useState<string>('all');

  const actions = useSalesRowActions({ onCancelSale, onDeleteSale, onDeletePayment });

  const persistedSalesFilters = useMemo(
    () => ({ tab, periodPreset, periodStartDate, periodEndDate, selectedCustomerId, customerFilterQuery, search }),
    [tab, periodPreset, periodStartDate, periodEndDate, selectedCustomerId, customerFilterQuery, search]
  );

  const restoreSalesFilters = useCallback((saved: typeof persistedSalesFilters) => {
    if (!saved || typeof saved !== 'object') return;
    if (saved.tab === 'items' || saved.tab === 'sales' || saved.tab === 'payments') setTab(saved.tab);
    if (saved.periodPreset) setPeriodPreset(saved.periodPreset);
    if (typeof saved.periodStartDate === 'string') setPeriodStartDate(saved.periodStartDate);
    if (typeof saved.periodEndDate === 'string') setPeriodEndDate(saved.periodEndDate);
    if (typeof saved.selectedCustomerId === 'string') setSelectedCustomerId(saved.selectedCustomerId);
    if (typeof saved.customerFilterQuery === 'string') setCustomerFilterQuery(saved.customerFilterQuery);
    if (typeof saved.search === 'string') setSearch(saved.search);
  }, []);

  usePersistOnHide('contacerta:nav:sales_filters', persistedSalesFilters, restoreSalesFilters);

  const todayIso = getTodayISODate();
  const effectivePeriodStart = periodStartDate || initialRange.startDate;
  const effectivePeriodEnd = periodEndDate || initialRange.endDate;

  const filteredCustomerBalancesForFilter = useMemo(() => filterCustomerBalancesForSalesQuery(balances, customerFilterQuery), [balances, customerFilterQuery]);
  const customerMap = useMemo(() => new Map(balances.map((b) => [b.customer.id, b])), [balances]);
  const saleMap = useMemo(() => new Map(sales.map((s) => [s.id, s])), [sales]);
  const selectedCustomerSummaryForFilter = useMemo(() => (selectedCustomerId === 'all' ? null : customerMap.get(selectedCustomerId) ?? null), [selectedCustomerId, customerMap]);
  const distinctProductNames = useMemo(() => collectDistinctSoldProductNames(saleItems, saleMap), [saleItems, saleMap]);
  const consolidatedTotals = useMemo(() => computeConsolidatedBalanceTotals(selectedCustomerSummaryForFilter, balances), [selectedCustomerSummaryForFilter, balances]);
  const periodProfit = useMemo(() => summarizePeriodProfit(sales, saleItems, products, effectivePeriodStart, effectivePeriodEnd, selectedCustomerId), [sales, saleItems, products, effectivePeriodStart, effectivePeriodEnd, selectedCustomerId]);

  const filteredItems = useMemo(() => filterSoldItems({ saleItems, saleMap, customerMap, selectedCustomerId, search, itemsStartDate, itemsEndDate, selectedItemFilter }), [saleItems, saleMap, customerMap, selectedCustomerId, search, itemsStartDate, itemsEndDate, selectedItemFilter]);
  const filteredSales = useMemo(() => filterSalesList({ sales, selectedCustomerId, search, salesStartDate, salesEndDate }), [sales, selectedCustomerId, search, salesStartDate, salesEndDate]);
  const filteredPayments = useMemo(() => filterPaymentsList({ payments, customerMap, selectedCustomerId, search }), [payments, customerMap, selectedCustomerId, search]);
  const filteredSalesTotals = useMemo(() => summarizeSalesTotals(filteredSales), [filteredSales]);
  const filteredItemsTotals = useMemo(() => summarizeSoldItemsTotals(filteredItems), [filteredItems]);

  function handleSelectPeriodPreset(nextPreset: Exclude<PeriodPreset, 'custom'>) {
    const range = getPeriodRangeForPreset(nextPreset, todayIso);
    setPeriodPreset(nextPreset);
    setPeriodStartDate(range.startDate);
    setPeriodEndDate(range.endDate);
  }

  function handleCustomPeriodDateChange(field: 'start' | 'end', value: string) {
    setPeriodPreset('custom');
    if (field === 'start') { setPeriodStartDate(value); if (periodEndDate && value && value > periodEndDate) setPeriodEndDate(value); }
    else { setPeriodEndDate(value); if (periodStartDate && value && value < periodStartDate) setPeriodStartDate(value); }
  }

  return {
    todayIso, periodPreset, effectivePeriodStart, effectivePeriodEnd,
    selectedCustomerId, setSelectedCustomerId, customerFilterQuery, setCustomerFilterQuery,
    customerFilterDropdownOpen, setCustomerFilterDropdownOpen, tab, setTab, search, setSearch,
    salesStartDate, setSalesStartDate, salesEndDate, setSalesEndDate,
    itemsStartDate, setItemsStartDate, itemsEndDate, setItemsEndDate, selectedItemFilter, setSelectedItemFilter,
    ...actions, filteredCustomerBalancesForFilter, customerMap, selectedCustomerSummaryForFilter,
    distinctProductNames, consolidatedTotals, periodProfit,
    filteredItems, filteredSales, filteredPayments, filteredSalesTotals, filteredItemsTotals,
    handleSelectPeriodPreset, handleCustomPeriodDateChange,
  };
}
