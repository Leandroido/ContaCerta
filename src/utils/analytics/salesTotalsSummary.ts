import type { Sale, SaleItem } from '@/src/types/ledger';

/** Totaliza quantidade de vendas ativas, canceladas e faturamento acumulado. */
export function summarizeSalesTotals(sales: Sale[]): {
  activeCount: number;
  cancelledCount: number;
  totalCents: number;
} {
  let activeCount = 0;
  let cancelledCount = 0;
  let totalCents = 0;

  for (const sale of sales) {
    if (sale.status === 'cancelled') {
      cancelledCount += 1;
    } else {
      activeCount += 1;
      totalCents += sale.totalCents;
    }
  }

  return { activeCount, cancelledCount, totalCents };
}

/** Totaliza linhas, quantidade, valor e unidades distintas dos itens vendidos. */
export function summarizeSoldItemsTotals(items: SaleItem[]): {
  linesCount: number;
  totalQuantity: number;
  totalCents: number;
  distinctUnits: string[];
} {
  let totalQuantity = 0;
  let totalCents = 0;
  const unitSet = new Set<string>();

  for (const item of items) {
    totalQuantity += item.quantity;
    totalCents += item.subtotalCents;
    if (item.unitSnapshot.trim()) {
      unitSet.add(item.unitSnapshot.trim());
    }
  }

  return {
    linesCount: items.length,
    totalQuantity: Math.round(totalQuantity * 10000) / 10000,
    totalCents,
    distinctUnits: Array.from(unitSet),
  };
}
