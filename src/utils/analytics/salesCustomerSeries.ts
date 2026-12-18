import type {
  CustomerSeriesMeta,
  MonthlyCustomerSegment,
  MonthlySalesByCustomerPoint,
  MonthlySalesByCustomerSeries,
} from '@/src/types/salesAnalytics';
import type { Sale } from '@/src/types/ledger';
import {
  buildMonthBuckets,
  CUSTOMER_CHART_COLORS,
  isDateInPeriod,
  OTHERS_COLOR,
} from '@/src/utils/analytics/salesPeriodHelpers';

/** Constrói série mensal empilhada por cliente destacando os maiores compradores. */
export function buildMonthlySalesByCustomerSeries(
  sales: Sale[],
  startDate: string,
  endDate: string,
  customerId?: string,
  maxNamedCustomers = 6
): MonthlySalesByCustomerSeries {
  const buckets = buildMonthBuckets(startDate, endDate);
  const filterCustomer = customerId && customerId !== 'all' ? customerId : null;

  const eligibleSales = sales.filter((sale) => {
    if (sale.status === 'cancelled') return false;
    if (filterCustomer && sale.customerId !== filterCustomer) return false;
    return isDateInPeriod(sale.saleDate, startDate, endDate);
  });

  const totalsByCustomer = new Map<string, { id: string; name: string; totalCents: number }>();
  for (const sale of eligibleSales) {
    const existing = totalsByCustomer.get(sale.customerId);
    if (existing) {
      existing.totalCents += sale.totalCents;
    } else {
      totalsByCustomer.set(sale.customerId, {
        id: sale.customerId,
        name: sale.customerNameSnapshot.trim() || 'Cliente',
        totalCents: sale.totalCents,
      });
    }
  }

  const ranked = Array.from(totalsByCustomer.values()).sort(
    (a, b) => b.totalCents - a.totalCents || a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' })
  );
  const topCustomers = ranked.slice(0, maxNamedCustomers);
  const topIds = new Set(topCustomers.map((customer) => customer.id));
  const otherCustomers = ranked.slice(maxNamedCustomers);

  const customersMeta: CustomerSeriesMeta[] = topCustomers.map((customer, index) => ({
    id: customer.id,
    name: customer.name,
    color: CUSTOMER_CHART_COLORS[index % CUSTOMER_CHART_COLORS.length],
    totalCents: customer.totalCents,
  }));

  if (otherCustomers.length > 0) {
    customersMeta.push({
      id: '__others__',
      name: `Outros (${otherCustomers.length})`,
      color: OTHERS_COLOR,
      totalCents: otherCustomers.reduce((sum, customer) => sum + customer.totalCents, 0),
    });
  }

  const monthCustomerTotals = new Map<string, Map<string, number>>();
  for (const bucket of buckets) monthCustomerTotals.set(bucket.monthKey, new Map());

  for (const sale of eligibleSales) {
    const map = monthCustomerTotals.get(sale.saleDate.slice(0, 7));
    if (!map) continue;
    const seriesId = topIds.has(sale.customerId) ? sale.customerId : '__others__';
    map.set(seriesId, (map.get(seriesId) ?? 0) + sale.totalCents);
  }

  const months: MonthlySalesByCustomerPoint[] = buckets.map((bucket) => {
    const map = monthCustomerTotals.get(bucket.monthKey)!;
    const segments: MonthlyCustomerSegment[] = [];
    let totalCents = 0;
    for (const meta of customersMeta) {
      const value = map.get(meta.id) ?? 0;
      if (value <= 0) continue;
      segments.push({ customerId: meta.id, name: meta.name, color: meta.color, totalCents: value });
      totalCents += value;
    }
    return { ...bucket, totalCents, segments };
  });

  return {
    months,
    customers: customersMeta,
    grandTotalCents: customersMeta.reduce((acc, customer) => acc + customer.totalCents, 0),
  };
}
