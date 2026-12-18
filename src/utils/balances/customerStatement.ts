/**
 * Construção do extrato individual detalhado do cliente com saldo acumulado cronológico.
 */
import { getTodayISODate } from '@/src/utils/formatters';
import { getPaymentMethodLabel } from '@/src/utils/validators';
import { computeCustomerBalances } from '@/src/utils/balances/customerBalances';
import { allocatePaymentsFIFO } from '@/src/utils/balances/fifoAllocation';
import type {
  Customer,
  CustomerStatement,
  Payment,
  Sale,
  SaleItem,
  StatementLedgerEntry,
  WorkspacePaymentMethod,
} from '@/src/types/ledger';

/** Monta o extrato financeiro completo de um cliente aplicando alocação FIFO nas vendas em aberto. */
export function buildCustomerStatement(
  customer: Customer,
  sales: Sale[],
  saleItems: SaleItem[],
  payments: Payment[],
  todayIso: string = getTodayISODate(),
  generatedAtIso: string = new Date().toISOString(),
  paymentMethods: ReadonlyArray<Pick<WorkspacePaymentMethod, 'code' | 'label'>> = []
): CustomerStatement {
  const [summary] = computeCustomerBalances([customer], sales, saleItems, payments, todayIso);
  const customerOpenSales = sales
    .filter((s) => s.customerId === customer.id && s.status !== 'cancelled')
    .sort((a, b) => a.saleDate.localeCompare(b.saleDate) || a.createdAtMs - b.createdAtMs);
  const openSaleIds = new Set(customerOpenSales.map((s) => s.id));
  const customerItems = saleItems
    .filter((i) => i.customerId === customer.id && openSaleIds.has(i.saleId))
    .sort((a, b) => a.saleDate.localeCompare(b.saleDate) || a.createdAtMs - b.createdAtMs);

  const itemsBySaleId = new Map<string, SaleItem[]>();
  for (const item of customerItems) {
    const arr = itemsBySaleId.get(item.saleId) ?? [];
    arr.push(item);
    itemsBySaleId.set(item.saleId, arr);
  }

  const customerPayments = payments
    .filter((p) => p.customerId === customer.id)
    .sort((a, b) => a.paymentDate.localeCompare(b.paymentDate) || a.createdAtMs - b.createdAtMs);
  const { saleAllocations } = allocatePaymentsFIFO(customerOpenSales, summary.totalPaidCents, todayIso);

  const enrichedSales = customerOpenSales.map((sale) => {
    const alloc = saleAllocations.get(sale.id) ?? { unpaidPortionCents: sale.totalCents, isOverdue: false };
    return { ...sale, items: itemsBySaleId.get(sale.id) ?? [], isOverdue: alloc.isOverdue, unpaidPortionCents: alloc.unpaidPortionCents };
  });

  type RawEntry = Omit<StatementLedgerEntry, 'runningBalanceCents'> & { sortTimestamp: number };
  const rawEntries: RawEntry[] = [
    ...enrichedSales.map((sale): RawEntry => {
      const itemSummary = sale.items.length
        ? sale.items.map((i) => `${i.quantity} ${i.unitSnapshot} ${i.productNameSnapshot}`).join(', ')
        : `${sale.itemCount} item(ns)`;
      return {
        id: `sale-${sale.id}`, date: sale.saleDate, kind: 'sale', referenceId: sale.id,
        description: `Venda a prazo (${sale.itemCount} ${sale.itemCount === 1 ? 'item' : 'itens'})`,
        details: sale.notes ? `${itemSummary} — ${sale.notes}` : itemSummary,
        dueDate: sale.dueDate, debitCents: sale.totalCents, creditCents: 0, sortTimestamp: sale.createdAtMs,
      };
    }),
    ...customerPayments.map((payment): RawEntry => ({
      id: `payment-${payment.id}`, date: payment.paymentDate, kind: 'payment', referenceId: payment.id,
      description: `Pagamento recebido (${getPaymentMethodLabel(payment.method, paymentMethods)})`,
      details: payment.notes || 'Abatimento de saldo devedor',
      debitCents: 0, creditCents: payment.amountCents, sortTimestamp: payment.createdAtMs,
    })),
  ].sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    if (a.kind !== b.kind) return a.kind === 'sale' ? -1 : 1;
    return a.sortTimestamp - b.sortTimestamp;
  });

  let runningBalance = 0;
  const ledgerEntries: StatementLedgerEntry[] = rawEntries.map(({ sortTimestamp: _ts, ...entry }) => {
    runningBalance += entry.debitCents - entry.creditCents;
    return { ...entry, runningBalanceCents: runningBalance };
  });

  return { summary, sales: enrichedSales, saleItems: customerItems, payments: customerPayments, ledgerEntries, generatedAtIso };
}

/** Retorna apenas as vendas do extrato que ainda possuem saldo em aberto. */
export function getReceivableSales(statement: CustomerStatement): CustomerStatement['sales'] {
  return statement.sales.filter((sale) => sale.unpaidPortionCents > 0);
}
