import { describe, expect, it } from 'vitest';
import {
  collectDistinctSoldProductNames,
  computeConsolidatedBalanceTotals,
  filterCustomerBalancesForSalesQuery,
  filterPaymentsList,
  filterSalesList,
  filterSoldItems,
} from '@/src/utils/sales/salesFilterHelpers';
import type { CustomerBalanceSummary, Payment, Sale, SaleItem } from '@/src/types/ledger';

describe('salesFilterHelpers', () => {
  const b1: CustomerBalanceSummary = {
    customer: { id: 'c1', ownerId: 'u1', name: 'Ana', phone: '11999', address: '', document: '123', notes: '', creditLimitCents: 0, createdAtMs: 1, updatedAtMs: 1 },
    totalPurchasedCents: 1000, totalPaidCents: 0, balanceDueCents: 1000, overdueCents: 400,
    openSalesCount: 1, itemsCount: 1, lastSaleDate: '2026-01-01', lastPaymentDate: null,
    nextDueDate: '2026-01-10', status: 'em_atraso', creditLimitExceeded: false,
  };
  const s1: Sale = { id: 's1', ownerId: 'u1', customerId: 'c1', customerNameSnapshot: 'Ana', saleDate: '2026-01-05', dueDate: '2026-01-10', totalCents: 1000, itemCount: 1, notes: 'festa', status: 'open', createdAtMs: 1, updatedAtMs: 1 };
  const s2: Sale = { id: 's2', ownerId: 'u1', customerId: 'c1', customerNameSnapshot: 'Ana', saleDate: '2026-01-06', dueDate: '2026-01-10', totalCents: 500, itemCount: 1, notes: '', status: 'cancelled', createdAtMs: 2, updatedAtMs: 2 };
  const i1: SaleItem = { id: 'i1', ownerId: 'u1', saleId: 's1', customerId: 'c1', productId: 'p1', productNameSnapshot: 'Bolo', unitSnapshot: 'un', quantity: 1, unitPriceCents: 1000, subtotalCents: 1000, saleDate: '2026-01-05', dueDate: '2026-01-10', createdAtMs: 1 };
  const i2: SaleItem = { id: 'i2', ownerId: 'u1', saleId: 's2', customerId: 'c1', productId: 'p2', productNameSnapshot: 'Pão', unitSnapshot: 'un', quantity: 1, unitPriceCents: 500, subtotalCents: 500, saleDate: '2026-01-06', dueDate: '2026-01-10', createdAtMs: 2 };
  const pay1: Payment = { id: 'pay1', ownerId: 'u1', customerId: 'c1', amountCents: 200, paymentDate: '2026-01-07', method: 'pix', notes: 'parcial', createdAtMs: 1 };

  const saleMap = new Map([['s1', s1], ['s2', s2]]);
  const customerMap = new Map([['c1', b1]]);

  it('filtra clientes, produtos distintos, totais consolidados, itens, vendas e pagamentos', () => {
    expect(filterCustomerBalancesForSalesQuery([b1], '123')).toHaveLength(1);
    expect(collectDistinctSoldProductNames([i1, i2], saleMap)).toEqual(['Bolo']);
    expect(computeConsolidatedBalanceTotals(null, [b1])).toEqual({ due: 1000, overdue: 400 });
    expect(filterSoldItems({ saleItems: [i1, i2], saleMap, customerMap, selectedCustomerId: 'all', search: 'bolo', itemsStartDate: '', itemsEndDate: '', selectedItemFilter: 'all' })).toHaveLength(1);
    expect(filterSalesList({ sales: [s1, s2], selectedCustomerId: 'all', search: 'festa', salesStartDate: '2026-01-01', salesEndDate: '2026-01-31' })).toHaveLength(1);
    expect(filterPaymentsList({ payments: [pay1], customerMap, selectedCustomerId: 'c1', search: 'parcial' })).toHaveLength(1);
  });

  it('cobre filtros vazios, busca por nome/telefone, cliente específico e exclusões por período/produto/termo', () => {
    expect(filterCustomerBalancesForSalesQuery([b1], '   ')).toHaveLength(1);
    expect(filterCustomerBalancesForSalesQuery([b1], '11999')).toHaveLength(1);
    expect(filterCustomerBalancesForSalesQuery([b1], 'inexistente')).toHaveLength(0);

    expect(computeConsolidatedBalanceTotals({ ...b1, balanceDueCents: -50 }, [b1])).toEqual({ due: 0, overdue: 400 });

    const otherSale: Sale = { ...s1, id: 's3', customerId: 'c2', customerNameSnapshot: 'Bruno', saleDate: '2025-12-01', notes: '' };
    const otherItem: SaleItem = { ...i1, id: 'i3', saleId: 's3', customerId: 'c2', productNameSnapshot: 'Torta', saleDate: '2025-12-01' };
    const fullSaleMap = new Map([['s1', s1], ['s2', s2], ['s3', otherSale]]);

    expect(
      filterSoldItems({ saleItems: [i1, i2, otherItem], saleMap: fullSaleMap, customerMap, selectedCustomerId: 'c1', search: 'ana', itemsStartDate: '2026-01-01', itemsEndDate: '', selectedItemFilter: 'Bolo' })
    ).toHaveLength(1);
    expect(
      filterSoldItems({ saleItems: [i1, otherItem], saleMap: fullSaleMap, customerMap, selectedCustomerId: 'all', search: 'xyz', itemsStartDate: '', itemsEndDate: '2026-01-31', selectedItemFilter: 'Torta' })
    ).toHaveLength(0);
    expect(
      filterSoldItems({ saleItems: [otherItem], saleMap: fullSaleMap, customerMap, selectedCustomerId: 'all', search: 'sem_match', itemsStartDate: '', itemsEndDate: '', selectedItemFilter: 'all' })
    ).toHaveLength(0);
    expect(
      filterSoldItems({ saleItems: [i1, otherItem], saleMap: fullSaleMap, customerMap, selectedCustomerId: 'all', search: '', itemsStartDate: '2026-01-01', itemsEndDate: '2026-01-31', selectedItemFilter: 'all' })
    ).toHaveLength(1);

    expect(
      filterSalesList({ sales: [s1, otherSale], selectedCustomerId: 'c1', search: 'sem_match', salesStartDate: '2026-01-01', salesEndDate: '' })
    ).toHaveLength(0);
    expect(
      filterSalesList({ sales: [s1, otherSale], selectedCustomerId: 'all', search: '', salesStartDate: '2026-01-01', salesEndDate: '2026-01-31' })
    ).toHaveLength(1);

    const otherPay: Payment = { ...pay1, id: 'pay2', customerId: 'c2', notes: '' };
    expect(
      filterPaymentsList({ payments: [pay1, otherPay], customerMap, selectedCustomerId: 'all', search: 'ana' })
    ).toHaveLength(1);
    expect(
      filterPaymentsList({ payments: [otherPay], customerMap, selectedCustomerId: 'all', search: 'xyz' })
    ).toHaveLength(0);
  });
});
