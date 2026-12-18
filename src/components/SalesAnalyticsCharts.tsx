import { useMemo, useState } from 'react';
import { getTodayISODate } from '@/src/utils/ledger';
import {
  buildItemRevenueSeries,
  buildMonthlySalesSeries,
  getPeriodRangeForPreset,
  type PeriodPreset,
} from '@/src/utils/salesAnalytics';
import { SalesPeriodSelectorCard } from '@/src/components/sales/analytics/SalesPeriodSelectorCard';
import { MonthlySalesBarChart } from '@/src/components/sales/analytics/MonthlySalesBarChart';
import { ItemRevenueBreakdownChart } from '@/src/components/sales/analytics/ItemRevenueBreakdownChart';
import type { Sale, SaleItem } from '@/src/types/ledger';

interface SalesAnalyticsChartsProps {
  sales: Sale[];
  saleItems: SaleItem[];
  selectedCustomerId: string;
  preset: PeriodPreset;
  startDate: string;
  endDate: string;
  onSelectPreset: (nextPreset: Exclude<PeriodPreset, 'custom'>) => void;
  onCustomDateChange: (field: 'start' | 'end', value: string) => void;
}

/**
 * Seção analítica de vendas compondo seletor de período, gráfico mensal e ranking por item.
 */
export function SalesAnalyticsCharts({
  sales,
  saleItems,
  selectedCustomerId,
  preset,
  startDate,
  endDate,
  onSelectPreset,
  onCustomDateChange,
}: SalesAnalyticsChartsProps) {
  const todayIso = getTodayISODate();
  const currentMonthRange = useMemo(() => getPeriodRangeForPreset('current_month', todayIso), [todayIso]);
  const [itemChartScope, setItemChartScope] = useState<'current_month' | 'period'>('period');
  const [activeSalesMonth, setActiveSalesMonth] = useState<string | null>(null);

  const effectiveStart = startDate || currentMonthRange.startDate;
  const effectiveEnd = endDate || currentMonthRange.endDate;

  const monthlySales = useMemo(
    () => buildMonthlySalesSeries(sales, effectiveStart, effectiveEnd, selectedCustomerId),
    [sales, effectiveStart, effectiveEnd, selectedCustomerId]
  );
  const itemsEffectiveStart = itemChartScope === 'current_month' ? currentMonthRange.startDate : effectiveStart;
  const itemsEffectiveEnd = itemChartScope === 'current_month' ? currentMonthRange.endDate : effectiveEnd;
  const itemRevenues = useMemo(
    () => buildItemRevenueSeries(saleItems, sales, itemsEffectiveStart, itemsEffectiveEnd, selectedCustomerId),
    [saleItems, sales, itemsEffectiveStart, itemsEffectiveEnd, selectedCustomerId]
  );

  const periodTotalSalesCents = monthlySales.reduce((acc, m) => acc + m.totalCents, 0);
  const periodTotalSalesCount = monthlySales.reduce((acc, m) => acc + m.salesCount, 0);
  const inspectedSalesMonth = useMemo(() => {
    if (activeSalesMonth) return monthlySales.find((m) => m.monthKey === activeSalesMonth) ?? null;
    return [...monthlySales].reverse().find((m) => m.totalCents > 0) ?? monthlySales[monthlySales.length - 1] ?? null;
  }, [activeSalesMonth, monthlySales]);

  return (
    <section className="space-y-4" aria-label="Análise e gráficos de vendas">
      <SalesPeriodSelectorCard
        preset={preset}
        effectiveStart={effectiveStart}
        effectiveEnd={effectiveEnd}
        periodTotalSalesCents={periodTotalSalesCents}
        periodTotalSalesCount={periodTotalSalesCount}
        onSelectPreset={(nextPreset) => {
          onSelectPreset(nextPreset);
          setActiveSalesMonth(null);
          setItemChartScope('period');
        }}
        onCustomDateChange={(field, value) => {
          onCustomDateChange(field, value);
          setItemChartScope('period');
          setActiveSalesMonth(null);
        }}
      />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <MonthlySalesBarChart
          preset={preset}
          monthlySales={monthlySales}
          periodTotalSalesCount={periodTotalSalesCount}
          inspectedSalesMonth={inspectedSalesMonth}
          onSelectMonth={setActiveSalesMonth}
        />
        <ItemRevenueBreakdownChart
          itemChartScope={itemChartScope}
          setItemChartScope={setItemChartScope}
          currentMonthRange={currentMonthRange}
          effectiveStart={effectiveStart}
          effectiveEnd={effectiveEnd}
          itemRevenues={itemRevenues}
        />
      </div>
    </section>
  );
}
