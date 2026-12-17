import { useCallback, useMemo, useState } from 'react';
import { usePersistOnHide } from '@/src/hooks/usePersistOnHide';
import { getTodayISODate } from '@/src/utils/ledger';
import {
  getPeriodRangeForPreset,
  isDateInPeriod,
  summarizePeriodProfit,
  summarizeSalesTotals,
  summarizeSoldItemsTotals,
  type PeriodPreset,
} from '@/src/utils/salesAnalytics';
import type {
  CustomerBalanceSummary,
  Payment,
  Product,
  Sale,
  SaleItem,
} from '@/src/types/ledger';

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
 * Gerencia filtros de período, cliente e abas da tela de Vendas, Itens e Recebimentos.
 */
export function useSalesFilters({
  balances,
  products,
  sales,
  saleItems,
  payments,
  onCancelSale,
  onDeleteSale,
  onDeletePayment,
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
  const [confirmDeleteSaleId, setConfirmDeleteSaleId] = useState<string | null>(null);
  const [confirmDeletePaymentId, setConfirmDeletePaymentId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const persistedSalesFilters = useMemo(
    () => ({
      tab,
      periodPreset,
      periodStartDate,
      periodEndDate,
      selectedCustomerId,
      customerFilterQuery,
      search,
    }),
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

  return {
    todayIso,
    periodPreset,
    effectivePeriodStart,
    effectivePeriodEnd,
    selectedCustomerId,
    setSelectedCustomerId,
    customerFilterQuery,
    setCustomerFilterQuery,
    customerFilterDropdownOpen,
    setCustomerFilterDropdownOpen,
    tab,
    setTab,
    search,
    setSearch,
    salesStartDate,
    setSalesStartDate,
    salesEndDate,
    setSalesEndDate,
    itemsStartDate,
    setItemsStartDate,
    itemsEndDate,
    setItemsEndDate,
    selectedItemFilter,
    setSelectedItemFilter,
    confirmDeleteSaleId,
    setConfirmDeleteSaleId,
    confirmDeletePaymentId,
    setConfirmDeletePaymentId,
    actionError,
    setActionError,
    filteredCustomerBalancesForFilter,
    customerMap,
    selectedCustomerSummaryForFilter,
    distinctProductNames,
    consolidatedTotals,
    periodProfit,
    filteredItems,
    filteredSales,
    filteredPayments,
    filteredSalesTotals,
    filteredItemsTotals,
    handleSelectPeriodPreset,
    handleCustomPeriodDateChange,
    handleSafeDeleteSale,
    handleSafeCancelSale,
    handleSafeDeletePayment,
  };
}
