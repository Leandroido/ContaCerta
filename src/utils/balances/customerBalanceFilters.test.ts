import { describe, expect, it } from 'vitest';
import {
  filterCustomerBalancesByName,
  filterCustomerBalancesByQuery,
} from '@/src/utils/balances/customerBalanceFilters';
import type { CustomerBalanceSummary } from '@/src/types/ledger';

function item(name: string, phone: string, document: string): CustomerBalanceSummary {
  return {
    customer: { id: name, ownerId: 'u1', name, phone, address: '', document, notes: '', creditLimitCents: 0, createdAtMs: 1, updatedAtMs: 1 },
    totalPurchasedCents: 0, totalPaidCents: 0, balanceDueCents: 0, overdueCents: 0,
    openSalesCount: 0, itemsCount: 0, lastSaleDate: null, lastPaymentDate: null,
    nextDueDate: null, status: 'quitado', creditLimitExceeded: false,
  };
}

describe('customerBalanceFilters', () => {
  const list = [item('João Silva', '11999990000', '123456'), item('Maria Souza', '11888880000', '987654')];

  it('filtra por nome, telefone ou documento ignorando acentos', () => {
    expect(filterCustomerBalancesByQuery(list, 'joao').map((i) => i.customer.name)).toEqual(['João Silva']);
    expect(filterCustomerBalancesByQuery(list, '9876').map((i) => i.customer.name)).toEqual(['Maria Souza']);
    expect(filterCustomerBalancesByName(list, '8888')).toEqual([]);
    expect(filterCustomerBalancesByName(list, 'maria').map((i) => i.customer.name)).toEqual(['Maria Souza']);
  });
});
