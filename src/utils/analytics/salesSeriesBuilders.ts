import type { ItemQuantityPoint, MonthlySalesPoint } from '@/src/types/salesAnalytics';
import type { Sale, SaleItem } from '@/src/types/ledger';
import { buildMonthBuckets, isDateInPeriod } from '@/src/utils/analytics/salesPeriodHelpers';

/** Constrói a série mensal de faturamento e quantidade de vendas ativas. */
export function buildMonthlySalesSeries(
  sales: Sale[],
  startDate: string,
  endDate: string,
  customerId?: string
): MonthlySalesPoint[] {
  const buckets = buildMonthBuckets(startDate, endDate);
  const bucketMap = new Map<string, MonthlySalesPoint>();
  for (const bucket of buckets) {
    bucketMap.set(bucket.monthKey, { ...bucket, totalCents: 0, salesCount: 0 });
  }

  const filterCustomer = customerId && customerId !== 'all' ? customerId : null;
  for (const sale of sales) {
    if (sale.status === 'cancelled') continue;
    if (filterCustomer && sale.customerId !== filterCustomer) continue;
    if (!isDateInPeriod(sale.saleDate, startDate, endDate)) continue;
    const point = bucketMap.get(sale.saleDate.slice(0, 7));
    if (!point) continue;
    point.totalCents += sale.totalCents;
    point.salesCount += 1;
  }

  return buckets.map((bucket) => bucketMap.get(bucket.monthKey)!);
}

function aggregateSalesItems(
  saleItems: SaleItem[],
  sales: Sale[],
  startDate: string,
  endDate: string,
  customerId?: string
): ItemQuantityPoint[] {
  const cancelledSaleIds = new Set(sales.filter((sale) => sale.status === 'cancelled').map((sale) => sale.id));
  const filterCustomer = customerId && customerId !== 'all' ? customerId : null;
  const grouped = new Map<string, ItemQuantityPoint>();

  for (const item of saleItems) {
    if (cancelledSaleIds.has(item.saleId)) continue;
    if (filterCustomer && item.customerId !== filterCustomer) continue;
    if (!isDateInPeriod(item.saleDate, startDate, endDate)) continue;

    const name = item.productNameSnapshot.trim() || 'Item sem nome';
    const unit = item.unitSnapshot.trim() || 'un';
    const key = `${name.toLowerCase()}__${unit.toLowerCase()}`;
    const existing = grouped.get(key);
    if (existing) {
      existing.totalQuantity = Math.round((existing.totalQuantity + item.quantity) * 10000) / 10000;
      existing.totalCents += item.subtotalCents;
      existing.linesCount += 1;
    } else {
      grouped.set(key, {
        key,
        name,
        unit,
        totalQuantity: Math.round(item.quantity * 10000) / 10000,
        totalCents: item.subtotalCents,
        linesCount: 1,
      });
    }
  }
  return Array.from(grouped.values());
}

/** Agrupa itens vendidos ordenados pela maior quantidade. */
export function buildItemQuantitySeries(
  saleItems: SaleItem[],
  sales: Sale[],
  startDate: string,
  endDate: string,
  customerId?: string
): ItemQuantityPoint[] {
  return aggregateSalesItems(saleItems, sales, startDate, endDate, customerId).sort(
    (a, b) =>
      b.totalQuantity - a.totalQuantity ||
      b.totalCents - a.totalCents ||
      a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' })
  );
}

/** Agrupa itens vendidos ordenados pelo maior faturamento em centavos. */
export function buildItemRevenueSeries(
  saleItems: SaleItem[],
  sales: Sale[],
  startDate: string,
  endDate: string,
  customerId?: string
): ItemQuantityPoint[] {
  return aggregateSalesItems(saleItems, sales, startDate, endDate, customerId).sort(
    (a, b) =>
      b.totalCents - a.totalCents ||
      b.totalQuantity - a.totalQuantity ||
      a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' })
  );
}
