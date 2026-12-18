import type { PeriodProfitSummary } from '@/src/types/salesAnalytics';
import type { Product, Sale, SaleItem } from '@/src/types/ledger';
import { isDateInPeriod } from '@/src/utils/analytics/salesPeriodHelpers';
import { calculateLineSubtotalCents } from '@/src/utils/formatters';

/** Resume receita, custo congelado/estimado, lucro bruto e margem do período. */
export function summarizePeriodProfit(
  sales: Sale[],
  saleItems: SaleItem[],
  products: Product[],
  startDate: string,
  endDate: string,
  customerId?: string
): PeriodProfitSummary {
  const filterCustomer = customerId && customerId !== 'all' ? customerId : null;
  const productById = new Map<string, Product>(products.map((product) => [product.id, product]));

  const activeSales = sales.filter((sale) => {
    if (sale.status === 'cancelled') return false;
    if (filterCustomer && sale.customerId !== filterCustomer) return false;
    return isDateInPeriod(sale.saleDate, startDate, endDate);
  });

  const activeSaleIds = new Set(activeSales.map((sale) => sale.id));
  const itemsBySaleId = new Map<string, SaleItem[]>();
  for (const item of saleItems) {
    if (!activeSaleIds.has(item.saleId)) continue;
    const list = itemsBySaleId.get(item.saleId) ?? [];
    list.push(item);
    itemsBySaleId.set(item.saleId, list);
  }

  let revenueCents = 0;
  let costCents = 0;
  let itemsCount = 0;
  let uncostedItemsCount = 0;
  let estimatedItemsCount = 0;

  for (const sale of activeSales) {
    revenueCents += sale.totalCents;
    const items = itemsBySaleId.get(sale.id) ?? [];

    if (items.length === 0) {
      if (typeof sale.costTotalCents === 'number' && Number.isFinite(sale.costTotalCents)) {
        costCents += Math.max(0, Math.round(sale.costTotalCents));
      } else {
        uncostedItemsCount += Math.max(1, sale.itemCount);
      }
      continue;
    }

    for (const item of items) {
      itemsCount += 1;
      if (typeof item.costSubtotalCents === 'number' && Number.isFinite(item.costSubtotalCents)) {
        costCents += Math.max(0, Math.round(item.costSubtotalCents));
      } else if (typeof item.unitCostCents === 'number' && Number.isFinite(item.unitCostCents)) {
        costCents += calculateLineSubtotalCents(item.quantity, item.unitCostCents);
      } else {
        const product = productById.get(item.productId);
        if (product && typeof product.costPriceCents === 'number' && Number.isFinite(product.costPriceCents)) {
          costCents += calculateLineSubtotalCents(item.quantity, product.costPriceCents);
          estimatedItemsCount += 1;
        } else {
          uncostedItemsCount += 1;
        }
      }
    }
  }

  const profitCents = revenueCents - costCents;
  const marginPercent = revenueCents > 0 ? Math.round((profitCents / revenueCents) * 1000) / 10 : null;

  return {
    revenueCents,
    costCents,
    profitCents,
    marginPercent,
    salesCount: activeSales.length,
    itemsCount,
    uncostedItemsCount,
    estimatedItemsCount,
  };
}
