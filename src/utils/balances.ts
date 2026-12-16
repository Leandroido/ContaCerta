import { formatBRL, formatDateBR, getGreetingByHour, getTodayISODate } from '@/src/utils/formatters';
import { getPaymentMethodLabel } from '@/src/utils/validators';
import type {
  Customer,
  CustomerBalanceSummary,
  CustomerDebtStatus,
  CustomerStatement,
  Payment,
  Sale,
  SaleItem,
  StatementLedgerEntry,
  WorkspacePaymentMethod,
} from '@/src/types/ledger';

/**
 * Allocates customer payments across open sales using FIFO (oldest dueDate/saleDate first)
 * so we know accurately which open sales remain unpaid and whether any unpaid portion is overdue.
 */
function allocatePaymentsFIFO(
  openSales: Sale[],
  totalPaidCents: number,
  todayIso: string
): {
  saleAllocations: Map<string, { unpaidPortionCents: number; isOverdue: boolean }>;
  overdueCents: number;
  nextDueDate: string | null;
} {
  const sortedSales = [...openSales].sort((a, b) => {
    if (a.dueDate !== b.dueDate) return a.dueDate.localeCompare(b.dueDate);
    if (a.saleDate !== b.saleDate) return a.saleDate.localeCompare(b.saleDate);
    return a.createdAtMs - b.createdAtMs;
  });

  let remainingCredit = Math.max(0, totalPaidCents);
  let overdueCents = 0;
  let nextDueDate: string | null = null;
  const saleAllocations = new Map<string, { unpaidPortionCents: number; isOverdue: boolean }>();

  for (const sale of sortedSales) {
    const applied = Math.min(sale.totalCents, remainingCredit);
    remainingCredit -= applied;
    const unpaidPortionCents = sale.totalCents - applied;
    const isOverdue = unpaidPortionCents > 0 && sale.dueDate < todayIso;

    if (isOverdue) {
      overdueCents += unpaidPortionCents;
    }
    if (unpaidPortionCents > 0 && !isOverdue && nextDueDate === null) {
      nextDueDate = sale.dueDate;
    }

    saleAllocations.set(sale.id, { unpaidPortionCents, isOverdue });
  }

  return { saleAllocations, overdueCents, nextDueDate };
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

      const lastSaleDate =
        custSales.length > 0
          ? custSales.reduce((max, s) => (s.saleDate > max ? s.saleDate : max), custSales[0].saleDate)
          : null;

      const lastPaymentDate =
        custPayments.length > 0
          ? custPayments.reduce((max, p) => (p.paymentDate > max ? p.paymentDate : max), custPayments[0].paymentDate)
          : null;

      let status: CustomerDebtStatus = 'quitado';
      if (balanceDueCents < 0) {
        status = 'credito';
      } else if (balanceDueCents === 0) {
        status = 'quitado';
      } else if (overdueCents > 0) {
        status = 'em_atraso';
      } else {
        status = 'em_dia';
      }

      const creditLimitExceeded = customer.creditLimitCents > 0 && balanceDueCents > customer.creditLimitCents;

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
        status,
        creditLimitExceeded,
      };
    })
    .sort((a, b) => a.customer.name.localeCompare(b.customer.name, 'pt-BR', { sensitivity: 'base' }));
}

function normalizeSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function filterCustomerBalancesByQuery(
  balances: CustomerBalanceSummary[],
  rawQuery: string
): CustomerBalanceSummary[] {
  const q = normalizeSearchText(rawQuery);
  if (!q) return balances;
  return balances.filter((item) => {
    const c = item.customer;
    return (
      normalizeSearchText(c.name).includes(q) ||
      normalizeSearchText(c.phone).includes(q) ||
      normalizeSearchText(c.document).includes(q)
    );
  });
}

export function filterCustomerBalancesByName(
  balances: CustomerBalanceSummary[],
  rawQuery: string
): CustomerBalanceSummary[] {
  const q = normalizeSearchText(rawQuery);
  if (!q) return balances;
  return balances.filter((item) => normalizeSearchText(item.customer.name).includes(q));
}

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
    return {
      ...sale,
      items: itemsBySaleId.get(sale.id) ?? [],
      isOverdue: alloc.isOverdue,
      unpaidPortionCents: alloc.unpaidPortionCents,
    };
  });

  type RawEntry = Omit<StatementLedgerEntry, 'runningBalanceCents'> & { sortTimestamp: number };
  const rawEntries: RawEntry[] = [];

  for (const sale of enrichedSales) {
    const itemSummary =
      sale.items.length > 0
        ? sale.items.map((i) => `${i.quantity} ${i.unitSnapshot} ${i.productNameSnapshot}`).join(', ')
        : `${sale.itemCount} item(ns)`;

    rawEntries.push({
      id: `sale-${sale.id}`,
      date: sale.saleDate,
      kind: 'sale',
      referenceId: sale.id,
      description: `Venda a prazo (${sale.itemCount} ${sale.itemCount === 1 ? 'item' : 'itens'})`,
      details: sale.notes ? `${itemSummary} — ${sale.notes}` : itemSummary,
      dueDate: sale.dueDate,
      debitCents: sale.totalCents,
      creditCents: 0,
      sortTimestamp: sale.createdAtMs,
    });
  }

  for (const payment of customerPayments) {
    rawEntries.push({
      id: `payment-${payment.id}`,
      date: payment.paymentDate,
      kind: 'payment',
      referenceId: payment.id,
      description: `Pagamento recebido (${getPaymentMethodLabel(payment.method, paymentMethods)})`,
      details: payment.notes || 'Abatimento de saldo devedor',
      debitCents: 0,
      creditCents: payment.amountCents,
      sortTimestamp: payment.createdAtMs,
    });
  }

  rawEntries.sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    if (a.kind !== b.kind) return a.kind === 'sale' ? -1 : 1;
    return a.sortTimestamp - b.sortTimestamp;
  });

  let runningBalance = 0;
  const ledgerEntries: StatementLedgerEntry[] = rawEntries.map(({ sortTimestamp: _ts, ...entry }) => {
    runningBalance += entry.debitCents - entry.creditCents;
    return {
      ...entry,
      runningBalanceCents: runningBalance,
    };
  });

  return {
    summary,
    sales: enrichedSales,
    saleItems: customerItems,
    payments: customerPayments,
    ledgerEntries,
    generatedAtIso,
  };
}

export function getReceivableSales(statement: CustomerStatement): CustomerStatement['sales'] {
  return statement.sales.filter((sale) => sale.unpaidPortionCents > 0);
}

function escapeCsvCell(value: string): string {
  const safe = /^[=+\-@]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function buildStatementCsv(statement: CustomerStatement): string {
  const { summary, ledgerEntries } = statement;
  const lines: string[] = [];

  lines.push(['Relatório Individual de Saldo Devedor', summary.customer.name].map(escapeCsvCell).join(';'));
  lines.push(['CPF/CNPJ', summary.customer.document || 'Não informado', 'Telefone', summary.customer.phone || 'Não informado'].map(escapeCsvCell).join(';'));
  lines.push(
    [
      'Total a Receber',
      formatBRL(Math.max(0, summary.balanceDueCents)),
      'Total em Atraso',
      formatBRL(summary.overdueCents),
    ]
      .map(escapeCsvCell)
      .join(';')
  );
  lines.push('');
  lines.push(['Data', 'Tipo', 'Descrição', 'Detalhes', 'Vencimento', 'Débito', 'Crédito', 'Saldo Acumulado'].map(escapeCsvCell).join(';'));

  for (const row of ledgerEntries) {
    lines.push(
      [
        formatDateBR(row.date),
        row.kind === 'sale' ? 'Venda' : 'Pagamento',
        row.description,
        row.details,
        row.dueDate ? formatDateBR(row.dueDate) : '—',
        row.debitCents > 0 ? formatBRL(row.debitCents) : '—',
        row.creditCents > 0 ? formatBRL(row.creditCents) : '—',
        formatBRL(row.runningBalanceCents),
      ]
        .map(escapeCsvCell)
        .join(';')
    );
  }

  return '\uFEFF' + lines.join('\n');
}

export function buildWhatsAppDebtSummary(
  statement: CustomerStatement,
  workspaceName?: string,
  workspacePixKeyOrNow?: string | Date,
  nowArg?: Date
): string {
  const company = workspaceName?.trim() || 'Minha Empresa';
  const customerName = statement.summary.customer.name.trim();
  const totalDueCents = Math.max(0, statement.summary.balanceDueCents);
  const pixKey = typeof workspacePixKeyOrNow === 'string' ? workspacePixKeyOrNow.trim() : '';
  const now = workspacePixKeyOrNow instanceof Date ? workspacePixKeyOrNow : (nowArg ?? new Date());
  const greeting = getGreetingByHour(now);
  const greetingLine = customerName
    ? `${greeting}, ${customerName}, tudo bem? Estou enviando seu extrato desse mês. Obrigado!`
    : `${greeting}, tudo bem? Estou enviando seu extrato desse mês. Obrigado!`;

  const lines = [
    `${company} - Extrato`,
    '',
    greetingLine,
    '',
    `Valor total: ${formatBRL(totalDueCents)}`,
  ];

  if (pixKey) {
    lines.push(`PIX: ${pixKey}`);
  }

  return lines.join('\n');
}
