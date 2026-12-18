/**
 * Alocação FIFO (mais antigo primeiro) de pagamentos sobre vendas em aberto.
 */
import type { Sale } from '@/src/types/ledger';

/** Resultado da alocação FIFO de pagamentos sobre vendas em aberto de um cliente. */
export interface FifoAllocationResult {
  saleAllocations: Map<string, { unpaidPortionCents: number; isOverdue: boolean }>;
  overdueCents: number;
  nextDueDate: string | null;
}

/**
 * Aloca pagamentos recebidos sobre vendas em aberto priorizando vencimento e data mais antigos.
 */
export function allocatePaymentsFIFO(
  openSales: Sale[],
  totalPaidCents: number,
  todayIso: string
): FifoAllocationResult {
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

    if (isOverdue) overdueCents += unpaidPortionCents;
    if (unpaidPortionCents > 0 && !isOverdue && nextDueDate === null) {
      nextDueDate = sale.dueDate;
    }

    saleAllocations.set(sale.id, { unpaidPortionCents, isOverdue });
  }

  return { saleAllocations, overdueCents, nextDueDate };
}
