/**
 * Hook de busca, filtragem por situação e exclusão segura de clientes.
 */
import { useMemo, useState } from 'react';
import type { CustomerFilterTab } from '@/src/types/customersPage';
import type { CustomerBalanceSummary } from '@/src/types/ledger';

interface UseCustomersPageStateOptions {
  balances: CustomerBalanceSummary[];
  onDeleteCustomer: (customerId: string) => Promise<void>;
}

/** Gerencia busca textual, filtro por status de carteira, confirmação e erros de exclusão. */
export function useCustomersPageState({ balances, onDeleteCustomer }: UseCustomersPageStateOptions) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<CustomerFilterTab>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  async function handleSafeDelete(customerId: string) {
    setActionError(null);
    try {
      await onDeleteCustomer(customerId);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Erro ao excluir cliente.');
    } finally {
      setConfirmDeleteId(null);
    }
  }

  const filteredBalances = useMemo(() => {
    const q = search.trim().toLowerCase();
    return balances.filter((item) => {
      if (filter === 'owing' && item.balanceDueCents <= 0) return false;
      if (filter === 'overdue' && item.status !== 'em_atraso') return false;
      if (filter === 'settled' && item.balanceDueCents > 0) return false;
      if (q) {
        const c = item.customer;
        if (
          !c.name.toLowerCase().includes(q) &&
          !c.phone.toLowerCase().includes(q) &&
          !c.document.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [balances, search, filter]);

  return {
    search,
    setSearch,
    filter,
    setFilter,
    confirmDeleteId,
    setConfirmDeleteId,
    actionError,
    setActionError,
    filteredBalances,
    handleSafeDelete,
  };
}
