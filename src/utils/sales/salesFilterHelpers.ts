import { isDateInPeriod } from '@/src/utils/salesAnalytics';
import type { CustomerBalanceSummary, Payment, Sale, SaleItem } from '@/src/types/ledger';

/** Filtra saldos de clientes pelo texto digitado no seletor (nome, telefone ou documento). */
export function filterCustomerBalancesForSalesQuery(
  balances: CustomerBalanceSummary[],
  query: string
): CustomerBalanceSummary[] {
  const q = query.trim().toLowerCase();
  if (!q) return balances;
  return balances.filter(
    (b) =>
      b.customer.name.toLowerCase().includes(q) ||
      b.customer.phone.toLowerCase().includes(q) ||
      b.customer.document.toLowerCase().includes(q)
  );
}

/** Lista nomes distintos de produtos vendidos em vendas não canceladas, ordenados em pt-BR. */
export function collectDistinctSoldProductNames(saleItems: SaleItem[], saleMap: Map<string, Sale>): string[] {
  const names = new Set<string>();
  for (const item of saleItems) {
    if (saleMap.get(item.saleId)?.status === 'cancelled') continue;
    const trimmed = item.productNameSnapshot.trim();
    if (trimmed) names.add(trimmed);
  }
  return Array.from(names).sort((a, b) => a.localeCompare(b, 'pt-BR', { sensitivity: 'base' }));
}

/** Consolida total a receber e total vencido para o cliente selecionado ou para toda a carteira. */
export function computeConsolidatedBalanceTotals(
  activeCustomerSummary: CustomerBalanceSummary | null,
  balances: CustomerBalanceSummary[]
): { due: number; overdue: number } {
  if (activeCustomerSummary) {
    return { due: Math.max(0, activeCustomerSummary.balanceDueCents), overdue: activeCustomerSummary.overdueCents };
  }
  return balances.reduce(
    (acc, b) => ({ due: acc.due + Math.max(0, b.balanceDueCents), overdue: acc.overdue + b.overdueCents }),
    { due: 0, overdue: 0 }
  );
}

/** Filtra itens vendidos por cliente, período, nome de produto e busca livre. */
export function filterSoldItems(p: {
  saleItems: SaleItem[]; saleMap: Map<string, Sale>; customerMap: Map<string, CustomerBalanceSummary>;
  selectedCustomerId: string; search: string; itemsStartDate: string; itemsEndDate: string; selectedItemFilter: string;
}): SaleItem[] {
  const q = p.search.trim().toLowerCase();
  return p.saleItems.filter((item) => {
    if (p.selectedCustomerId !== 'all' && item.customerId !== p.selectedCustomerId) return false;
    if (p.saleMap.get(item.saleId)?.status === 'cancelled') return false;
    if ((p.itemsStartDate || p.itemsEndDate) && !isDateInPeriod(item.saleDate, p.itemsStartDate || undefined, p.itemsEndDate || undefined)) return false;
    if (p.selectedItemFilter !== 'all' && item.productNameSnapshot.trim() !== p.selectedItemFilter) return false;
    if (q) {
      const custName = p.customerMap.get(item.customerId)?.customer.name.toLowerCase() ?? '';
      if (!item.productNameSnapshot.toLowerCase().includes(q) && !custName.includes(q)) return false;
    }
    return true;
  });
}

/** Filtra vendas por cliente, período e texto de busca (nome do cliente ou observações). */
export function filterSalesList(p: {
  sales: Sale[]; selectedCustomerId: string; search: string; salesStartDate: string; salesEndDate: string;
}): Sale[] {
  const q = p.search.trim().toLowerCase();
  return p.sales.filter((sale) => {
    if (p.selectedCustomerId !== 'all' && sale.customerId !== p.selectedCustomerId) return false;
    if ((p.salesStartDate || p.salesEndDate) && !isDateInPeriod(sale.saleDate, p.salesStartDate || undefined, p.salesEndDate || undefined)) return false;
    if (q && !sale.customerNameSnapshot.toLowerCase().includes(q) && !sale.notes.toLowerCase().includes(q)) return false;
    return true;
  });
}

/** Filtra recebimentos por cliente e busca livre (nome do cliente ou observações). */
export function filterPaymentsList(p: {
  payments: Payment[]; customerMap: Map<string, CustomerBalanceSummary>; selectedCustomerId: string; search: string;
}): Payment[] {
  const q = p.search.trim().toLowerCase();
  return p.payments.filter((pay) => {
    if (p.selectedCustomerId !== 'all' && pay.customerId !== p.selectedCustomerId) return false;
    if (q) {
      const custName = p.customerMap.get(pay.customerId)?.customer.name.toLowerCase() ?? '';
      if (!custName.includes(q) && !pay.notes.toLowerCase().includes(q)) return false;
    }
    return true;
  });
}
