/**
 * Consolidação da posição financeira e status de adimplência por cliente.
 */
import { getTodayISODate } from '@/src/utils/formatters';
import { allocatePaymentsFIFO } from '@/src/utils/balances/fifoAllocation';
import type {
  Customer,
  CustomerBalanceSummary,
  CustomerDebtStatus,
  Payment,
  Sale,
  SaleItem,
} from '@/src/types/ledger';

function resolveDebtStatus(balanceDueCents: number, overdueCents: number): CustomerDebtStatus {
  if (balanceDueCents < 0) return 'credito';
  if (balanceDueCents === 0) return 'quitado';
  return overdueCents > 0 ? 'em_atraso' : 'em_dia';
}

/**
 * Consolida a posição financeira de cada cliente a partir das vendas ativas e pagamentos recebidos.
 */
export function computeCustomerBalances(
  customers: Customer[],
  sales: Sale[],
  saleItems: SaleItem[],
  payments: Payment[],
  todayIso: string = getTodayISODate()
): CustomerBalanceSummary[] {
  const openSalesByCustomer = new Map<string, Sale[]>();
  const openSaleIds = new Set<string>();
  for (const sale of sales) {
    if (sale.status === 'cancelled') continue;
    openSaleIds.add(sale.id);
    const list = openSalesByCustomer.get(sale.customerId) ?? [];
    list.push(sale);
    openSalesByCustomer.set(sale.customerId, list);
  }

  const itemCountByCustomer = new Map<string, number>();
  for (const item of saleItems) {
    if (!openSaleIds.has(item.saleId)) continue;
    itemCountByCustomer.set(item.customerId, (itemCountByCustomer.get(item.customerId) ?? 0) + 1);
  }

  const paymentsByCustomer = new Map<string, Payment[]>();
  for (const payment of payments) {
    const list = paymentsByCustomer.get(payment.customerId) ?? [];
    list.push(payment);
    paymentsByCustomer.set(payment.customerId, list);
  }

  return customers
    .map((customer) => {
      const custSales = openSalesByCustomer.get(customer.id) ?? [];
      const custPayments = paymentsByCustomer.get(customer.id) ?? [];
      const totalPurchasedCents = custSales.reduce((acc, s) => acc + s.totalCents, 0);
      const totalPaidCents = custPayments.reduce((acc, p) => acc + p.amountCents, 0);
      const balanceDueCents = totalPurchasedCents - totalPaidCents;
      const { overdueCents, nextDueDate } = allocatePaymentsFIFO(custSales, totalPaidCents, todayIso);

      const lastSaleDate = custSales.length
        ? custSales.reduce((max, s) => (s.saleDate > max ? s.saleDate : max), custSales[0].saleDate)
        : null;
      const lastPaymentDate = custPayments.length
        ? custPayments.reduce((max, p) => (p.paymentDate > max ? p.paymentDate : max), custPayments[0].paymentDate)
        : null;

      return {
        customer,
        totalPurchasedCents,
        totalPaidCents,
        balanceDueCents,
        overdueCents,
        openSalesCount: custSales.length,
        itemsCount: itemCountByCustomer.get(customer.id) ?? 0,
        lastSaleDate,
        lastPaymentDate,
        nextDueDate,
        status: resolveDebtStatus(balanceDueCents, overdueCents),
        creditLimitExceeded: customer.creditLimitCents > 0 && balanceDueCents > customer.creditLimitCents,
      };
    })
    .sort((a, b) => a.customer.name.localeCompare(b.customer.name, 'pt-BR', { sensitivity: 'base' }));
}
