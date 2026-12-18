/** Período predefinido para filtros de gráficos e indicadores de vendas. */
export type PeriodPreset = '12m' | 'current_month' | '3m' | '6m' | 'custom';

/** Ponto mensal consolidado da série de faturamento. */
export interface MonthlySalesPoint {
  monthKey: string;
  label: string;
  fullLabel: string;
  totalCents: number;
  salesCount: number;
}

/** Agregação de quantidade e faturamento por item vendido. */
export interface ItemQuantityPoint {
  key: string;
  name: string;
  unit: string;
  totalQuantity: number;
  totalCents: number;
  linesCount: number;
}

/** Metadados de cor e totalização de uma série de cliente no gráfico empilhado. */
export interface CustomerSeriesMeta {
  id: string;
  name: string;
  color: string;
  totalCents: number;
}

/** Fatia mensal correspondente a um cliente específico. */
export interface MonthlyCustomerSegment {
  customerId: string;
  name: string;
  color: string;
  totalCents: number;
}

/** Ponto mensal detalhado por cliente. */
export interface MonthlySalesByCustomerPoint {
  monthKey: string;
  label: string;
  fullLabel: string;
  totalCents: number;
  segments: MonthlyCustomerSegment[];
}

/** Série completa de faturamento mensal segmentado por cliente. */
export interface MonthlySalesByCustomerSeries {
  months: MonthlySalesByCustomerPoint[];
  customers: CustomerSeriesMeta[];
  grandTotalCents: number;
}

/** Resumo financeiro de receita, custo, lucro e margem no período. */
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
