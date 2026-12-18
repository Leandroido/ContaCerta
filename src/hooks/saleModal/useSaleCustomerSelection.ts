/**
 * Gerencia busca, autocomplete por teclado e seleção do cliente no modal de venda.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { CustomerBalanceSummary } from '@/src/types/ledger';
import { filterCustomerBalancesByQuery } from '@/src/utils/ledger';

export function useSaleCustomerSelection(opts: {
  open: boolean;
  isEditing: boolean;
  mergedBalances: CustomerBalanceSummary[];
  initialSelectedId: string;
  lastCustomerId?: string;
  onClearError: () => void;
}) {
  const initialSummary = opts.mergedBalances.find((b) => b.customer.id === opts.initialSelectedId) ?? null;

  const [customerId, setCustomerId] = useState(initialSummary ? opts.initialSelectedId : '');
  const [customerQuery, setCustomerQuery] = useState(initialSummary?.customer.name ?? '');
  const [customerDropdownOpen, setCustomerDropdownOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const customerInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!opts.open || opts.isEditing) return;
    const frame = requestAnimationFrame(() => customerInputRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [opts.open, opts.isEditing]);

  const selectedSummary = opts.mergedBalances.find((b) => b.customer.id === customerId) ?? null;
  const lastCustomerSummary =
    !opts.isEditing && opts.lastCustomerId && opts.lastCustomerId !== customerId
      ? opts.mergedBalances.find((b) => b.customer.id === opts.lastCustomerId) ?? null
      : null;

  const filteredCustomers = useMemo(() => {
    if (selectedSummary && customerQuery.trim() === selectedSummary.customer.name.trim()) {
      return opts.mergedBalances;
    }
    return filterCustomerBalancesByQuery(opts.mergedBalances, customerQuery);
  }, [opts.mergedBalances, customerQuery, selectedSummary]);

  function selectCustomer(summary: CustomerBalanceSummary) {
    setCustomerId(summary.customer.id);
    setCustomerQuery(summary.customer.name);
    setCustomerDropdownOpen(false);
    setHighlightedIndex(0);
    opts.onClearError();
  }

  function clearSelectedCustomer() {
    setCustomerId('');
    setCustomerQuery('');
    setCustomerDropdownOpen(true);
    setHighlightedIndex(0);
    customerInputRef.current?.focus();
  }

  function handleCustomerInputChange(nextValue: string) {
    setCustomerQuery(nextValue);
    setCustomerDropdownOpen(true);
    setHighlightedIndex(0);
    if (selectedSummary && nextValue !== selectedSummary.customer.name) setCustomerId('');
  }

  function handleCustomerKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setCustomerDropdownOpen(true);
      setHighlightedIndex((prev) =>
        filteredCustomers.length === 0 ? 0 : Math.min(prev + 1, filteredCustomers.length - 1)
      );
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((prev) => Math.max(prev - 1, 0));
    } else if (e.key === 'Enter' && customerDropdownOpen && filteredCustomers.length > 0) {
      e.preventDefault();
      const target = filteredCustomers[highlightedIndex] ?? filteredCustomers[0];
      if (target) selectCustomer(target);
    } else if (e.key === 'Escape') {
      setCustomerDropdownOpen(false);
    }
  }

  return {
    customerId,
    setCustomerId,
    customerQuery,
    setCustomerQuery,
    customerDropdownOpen,
    setCustomerDropdownOpen,
    highlightedIndex,
    selectedSummary,
    lastCustomerSummary,
    filteredCustomers,
    customerInputRef,
    selectCustomer,
    clearSelectedCustomer,
    handleCustomerInputChange,
    handleCustomerKeyDown,
  };
}
