/**
 * Barrel público das análises e totalizadores de vendas do ContaCerta.
 */
export type {
  CustomerSeriesMeta,
  ItemQuantityPoint,
  MonthlyCustomerSegment,
  MonthlySalesByCustomerPoint,
  MonthlySalesByCustomerSeries,
  MonthlySalesPoint,
  PeriodPreset,
  PeriodProfitSummary,
} from '@/src/types/salesAnalytics';

export {
  buildMonthBuckets,
  CUSTOMER_CHART_COLORS,
  formatQuantityBR,
  getPeriodRangeForPreset,
  isDateInPeriod,
} from '@/src/utils/analytics/salesPeriodHelpers';

export {
  buildItemQuantitySeries,
  buildItemRevenueSeries,
  buildMonthlySalesSeries,
} from '@/src/utils/analytics/salesSeriesBuilders';

export { buildMonthlySalesByCustomerSeries } from '@/src/utils/analytics/salesCustomerSeries';
export { summarizePeriodProfit } from '@/src/utils/analytics/salesProfitSummary';
export { summarizeSalesTotals, summarizeSoldItemsTotals } from '@/src/utils/analytics/salesTotalsSummary';
