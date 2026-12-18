/**
 * Hook de métricas financeiras, filtros rápidos, busca e ações iniciais da Visão Geral.
 */
import { useMemo, useState } from 'react';
import type { CustomerBalanceSummary } from '@/src/types/ledger';
import type { OverviewQuickFilter } from '@/src/types/overview';
import { filterCustomerBalancesByName } from '@/src/utils/ledger';

interface UseOverviewMetricsOptions {
  balances: CustomerBalanceSummary[];
  onSeedSampleData: () => Promise<void>;
}

/**
 * Calcula totais a receber/atraso, aplica filtro rápido ou busca por nome e controla seed inicial.
 */
export function useOverviewMetrics({ balances, onSeedSampleData }: UseOverviewMetricsOptions) {
  const [seeding, setSeeding] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [quickFilter, setQuickFilter] = useState<OverviewQuickFilter>('open');
  const [actionError, setActionError] = useState<string | null>(null);

  const totalReceivableCents = useMemo(
    () => balances.reduce((acc, b) => acc + Math.max(0, b.balanceDueCents), 0),
    [balances]
  );
  const totalOverdueCents = useMemo(
    () => balances.reduce((acc, b) => acc + b.overdueCents, 0),
    [balances]
  );

  const trimmedSearch = searchQuery.trim();
  const isSearching = trimmedSearch.length > 0;

  const openBalanceCustomers = useMemo(
    () => balances.filter((b) => b.balanceDueCents > 0),
    [balances]
  );
  const overdueCustomers = useMemo(
    () => openBalanceCustomers.filter((b) => b.status === 'em_atraso'),
    [openBalanceCustomers]
  );

  const displayedCustomers = useMemo(() => {
    if (isSearching) return filterCustomerBalancesByName(balances, trimmedSearch);
    if (quickFilter === 'overdue') return overdueCustomers;
    return openBalanceCustomers;
  }, [isSearching, quickFilter, openBalanceCustomers, overdueCustomers, balances, trimmedSearch]);

  async function handleSeed() {
    setActionError(null);
    setSeeding(true);
    try {
      await onSeedSampleData();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Erro ao carregar dados de exemplo.');
    } finally {
      setSeeding(false);
    }
  }

  return {
    seeding,
    searchQuery,
    setSearchQuery,
    quickFilter,
    setQuickFilter,
    actionError,
    setActionError,
    totalReceivableCents,
    totalOverdueCents,
    trimmedSearch,
    isSearching,
    openBalanceCustomers,
    overdueCustomers,
    displayedCustomers,
    handleSeed,
  };
}
