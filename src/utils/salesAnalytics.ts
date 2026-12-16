import { calculateLineSubtotalCents } from '@/src/utils/formatters';
import type { Product, Sale, SaleItem } from '@/src/types/ledger';

export type PeriodPreset = '12m' | 'current_month' | '3m' | '6m' | 'custom';

export interface MonthlySalesPoint {
  monthKey: string;
  label: string;
  fullLabel: string;
  totalCents: number;
  salesCount: number;
}

export interface ItemQuantityPoint {
  key: string;
  name: string;
  unit: string;
  totalQuantity: number;
  totalCents: number;
  linesCount: number;
}

export interface CustomerSeriesMeta {
  id: string;
  name: string;
  color: string;
  totalCents: number;
}

export interface MonthlyCustomerSegment {
  customerId: string;
  name: string;
  color: string;
  totalCents: number;
}

export interface MonthlySalesByCustomerPoint {
  monthKey: string;
  label: string;
  fullLabel: string;
  totalCents: number;
  segments: MonthlyCustomerSegment[];
}

export interface MonthlySalesByCustomerSeries {
  months: MonthlySalesByCustomerPoint[];
  customers: CustomerSeriesMeta[];
  grandTotalCents: number;
}

export interface PeriodProfitSummary {
  revenueCents: number;
  costCents: number;
  profitCents: number;
  marginPercent: number | null;
  salesCount: number;
  itemsCount: number;
  uncostedItemsCount: number;
  estimatedItemsCount: number;
}

const MONTH_SHORT_PT = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const MONTH_FULL_PT = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

export const CUSTOMER_CHART_COLORS = [
  '#0f172a',
  '#059669',
  '#0284c7',
  '#d97706',
  '#7c3aed',
  '#e11d48',
];

const OTHERS_COLOR = '#94a3b8';

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function parseYearMonth(isoDate: string): { year: number; month: number } {
  const [yStr, mStr] = isoDate.split('-');
  const year = Number(yStr) || new Date().getFullYear();
  const month = Math.min(12, Math.max(1, Number(mStr) || 1));
  return { year, month };
}

function lastDayOfMonthISO(year: number, month: number): string {
  const d = new Date(Date.UTC(year, month, 0));
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
}

function shiftMonth(year: number, month: number, deltaMonths: number): { year: number; month: number } {
  const zeroIndexed = year * 12 + (month - 1) + deltaMonths;
  const newYear = Math.floor(zeroIndexed / 12);
  const newMonth = (zeroIndexed % 12 + 12) % 12 + 1;
  return { year: newYear, month: newMonth };
}

function formatMonthMeta(monthKey: string): { label: string; fullLabel: string } {
  const { year, month } = parseYearMonth(`${monthKey}-01`);
  const shortYear = String(year).slice(-2);
  const idx = month - 1;
  return {
    label: `${MONTH_SHORT_PT[idx]}/${shortYear}`,
    fullLabel: `${MONTH_FULL_PT[idx]} de ${year}`,
  };
}

export function getPeriodRangeForPreset(
  preset: Exclude<PeriodPreset, 'custom'>,
  todayIso: string
): { startDate: string; endDate: string } {
  const { year, month } = parseYearMonth(todayIso);
  const endDate = lastDayOfMonthISO(year, month);

  const monthsBack =
    preset === 'current_month' ? 0 : preset === '3m' ? 2 : preset === '6m' ? 5 : 11;
  const startYm = shiftMonth(year, month, -monthsBack);
  const startDate = `${startYm.year}-${pad2(startYm.month)}-01`;

  return { startDate, endDate };
}

export function isDateInPeriod(dateIso: string, startDate?: string, endDate?: string): boolean {
  if (!dateIso) return false;
  if (startDate && dateIso < startDate) return false;
  if (endDate && dateIso > endDate) return false;
  return true;
}

export function buildMonthBuckets(
  startDate: string,
  endDate: string,
  maxMonths = 36
): Array<{ monthKey: string; label: string; fullLabel: string }> {
  const normalizedStart = startDate <= endDate ? startDate : endDate;
  const normalizedEnd = startDate <= endDate ? endDate : startDate;

  const startYm = parseYearMonth(normalizedStart);
  const endYm = parseYearMonth(normalizedEnd);

  const totalMonths = (endYm.year - startYm.year) * 12 + (endYm.month - startYm.month) + 1;
  const effectiveStart =
    totalMonths > maxMonths ? shiftMonth(endYm.year, endYm.month, -(maxMonths - 1)) : startYm;

  const buckets: Array<{ monthKey: string; label: string; fullLabel: string }> = [];
  let cursor = { ...effectiveStart };
  while (cursor.year < endYm.year || (cursor.year === endYm.year && cursor.month <= endYm.month)) {
    const monthKey = `${cursor.year}-${pad2(cursor.month)}`;
    const meta = formatMonthMeta(monthKey);
    buckets.push({ monthKey, ...meta });
    cursor = shiftMonth(cursor.year, cursor.month, 1);
  }

  return buckets;
}

export function buildMonthlySalesSeries(
  sales: Sale[],
  startDate: string,
  endDate: string,
  customerId?: string
): MonthlySalesPoint[] {
  const buckets = buildMonthBuckets(startDate, endDate);
  const bucketMap = new Map<string, MonthlySalesPoint>();
  for (const b of buckets) {
    bucketMap.set(b.monthKey, {
      ...b,
      totalCents: 0,
      salesCount: 0,
    });
  }

  const filterCustomer = customerId && customerId !== 'all' ? customerId : null;

  for (const sale of sales) {
    if (sale.status === 'cancelled') continue;
    if (filterCustomer && sale.customerId !== filterCustomer) continue;
    if (!isDateInPeriod(sale.saleDate, startDate, endDate)) continue;

    const monthKey = sale.saleDate.slice(0, 7);
    const point = bucketMap.get(monthKey);
    if (!point) continue;
    point.totalCents += sale.totalCents;
    point.salesCount += 1;
  }

  return buckets.map((b) => bucketMap.get(b.monthKey)!);
}

function aggregateSalesItems(
  saleItems: SaleItem[],
  sales: Sale[],
  startDate: string,
  endDate: string,
  customerId?: string
): ItemQuantityPoint[] {
  const cancelledSaleIds = new Set(sales.filter((s) => s.status === 'cancelled').map((s) => s.id));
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

  const rankedCustomers = Array.from(totalsByCustomer.values()).sort(
    (a, b) => b.totalCents - a.totalCents || a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' })
  );

  const topCustomers = rankedCustomers.slice(0, maxNamedCustomers);
  const topIds = new Set(topCustomers.map((c) => c.id));
  const otherCustomers = rankedCustomers.slice(maxNamedCustomers);

  const customersMeta: CustomerSeriesMeta[] = topCustomers.map((c, idx) => ({
    id: c.id,
    name: c.name,
    color: CUSTOMER_CHART_COLORS[idx % CUSTOMER_CHART_COLORS.length],
    totalCents: c.totalCents,
  }));

  if (otherCustomers.length > 0) {
    customersMeta.push({
      id: '__others__',
      name: `Outros (${otherCustomers.length})`,
      color: OTHERS_COLOR,
      totalCents: otherCustomers.reduce((sum, c) => sum + c.totalCents, 0),
    });
  }

  const monthCustomerTotals = new Map<string, Map<string, number>>();
  for (const b of buckets) {
    monthCustomerTotals.set(b.monthKey, new Map());
  }

  for (const sale of eligibleSales) {
    const monthKey = sale.saleDate.slice(0, 7);
    const map = monthCustomerTotals.get(monthKey);
    if (!map) continue;
    const seriesId = topIds.has(sale.customerId) ? sale.customerId : '__others__';
    map.set(seriesId, (map.get(seriesId) ?? 0) + sale.totalCents);
  }

  const months: MonthlySalesByCustomerPoint[] = buckets.map((b) => {
    const map = monthCustomerTotals.get(b.monthKey)!;
    const segments: MonthlyCustomerSegment[] = [];
    let monthTotal = 0;

    for (const meta of customersMeta) {
      const value = map.get(meta.id) ?? 0;
      if (value > 0) {
        segments.push({
          customerId: meta.id,
          name: meta.name,
          color: meta.color,
          totalCents: value,
        });
        monthTotal += value;
      }
    }

    return {
      ...b,
      totalCents: monthTotal,
      segments,
    };
  });

  const grandTotalCents = customersMeta.reduce((acc, c) => acc + c.totalCents, 0);

  return {
    months,
    customers: customersMeta,
    grandTotalCents,
  };
}

export function summarizePeriodProfit(
  sales: Sale[],
  saleItems: SaleItem[],
  products: Product[],
  startDate: string,
  endDate: string,
  customerId?: string
): PeriodProfitSummary {
  const filterCustomer = customerId && customerId !== 'all' ? customerId : null;
  const productById = new Map<string, Product>();
  for (const p of products) {
    productById.set(p.id, p);
  }

  const activeSales = sales.filter((sale) => {
    if (sale.status === 'cancelled') return false;
    if (filterCustomer && sale.customerId !== filterCustomer) return false;
    return isDateInPeriod(sale.saleDate, startDate, endDate);
  });

  const activeSaleIds = new Set(activeSales.map((s) => s.id));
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
        const prod = productById.get(item.productId);
        if (prod && typeof prod.costPriceCents === 'number' && Number.isFinite(prod.costPriceCents)) {
          costCents += calculateLineSubtotalCents(item.quantity, prod.costPriceCents);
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

export function formatQuantityBR(quantity: number): string {
  return new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 3,
  }).format(quantity);
}
