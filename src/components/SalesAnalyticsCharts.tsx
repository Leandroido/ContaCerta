import React, { useMemo, useState } from 'react';
import { BarChart3, Calendar, Package } from 'lucide-react';
import { formatBRL, formatDateBR, getTodayISODate } from '@/src/lib/ledger';
import {
  buildItemQuantitySeries,
  buildMonthlySalesSeries,
  formatQuantityBR,
  getPeriodRangeForPreset,
  type PeriodPreset,
} from '@/src/lib/salesAnalytics';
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

const PRESET_OPTIONS: Array<{ id: Exclude<PeriodPreset, 'custom'>; label: string }> = [
  { id: 'current_month', label: 'Mês atual' },
  { id: '3m', label: '3 meses' },
  { id: '6m', label: '6 meses' },
  { id: '12m', label: 'Últimos 12 meses' },
];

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

  function handleSelectPreset(nextPreset: Exclude<PeriodPreset, 'custom'>) {
    onSelectPreset(nextPreset);
    setActiveSalesMonth(null);
    setItemChartScope('period');
  }

  function handleCustomDateChange(field: 'start' | 'end', value: string) {
    onCustomDateChange(field, value);
    setItemChartScope('period');
    setActiveSalesMonth(null);
  }

  const effectiveStart = startDate || currentMonthRange.startDate;
  const effectiveEnd = endDate || currentMonthRange.endDate;

  const monthlySales = useMemo(
    () => buildMonthlySalesSeries(sales, effectiveStart, effectiveEnd, selectedCustomerId),
    [sales, effectiveStart, effectiveEnd, selectedCustomerId]
  );

  const itemsEffectiveStart = itemChartScope === 'current_month' ? currentMonthRange.startDate : effectiveStart;
  const itemsEffectiveEnd = itemChartScope === 'current_month' ? currentMonthRange.endDate : effectiveEnd;

  const itemQuantities = useMemo(
    () => buildItemQuantitySeries(saleItems, sales, itemsEffectiveStart, itemsEffectiveEnd, selectedCustomerId),
    [saleItems, sales, itemsEffectiveStart, itemsEffectiveEnd, selectedCustomerId]
  );

  const periodTotalSalesCents = monthlySales.reduce((acc, m) => acc + m.totalCents, 0);
  const periodTotalSalesCount = monthlySales.reduce((acc, m) => acc + m.salesCount, 0);
  const maxMonthlyCents = Math.max(100, ...monthlySales.map((m) => m.totalCents));

  const inspectedSalesMonth = useMemo(() => {
    if (activeSalesMonth) {
      return monthlySales.find((m) => m.monthKey === activeSalesMonth) ?? null;
    }
    const nonEmpty = [...monthlySales].reverse().find((m) => m.totalCents > 0);
    return nonEmpty ?? monthlySales[monthlySales.length - 1] ?? null;
  }, [activeSalesMonth, monthlySales]);

  const visibleItems = itemQuantities.slice(0, 10);
  const maxItemQty = Math.max(1, ...visibleItems.map((i) => i.totalQuantity));

  return (
    <section className="space-y-4" aria-label="Análise e gráficos de vendas">
      {/* Shared Period Selector Card */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-slate-600 shrink-0" />
            <h2 className="text-sm font-semibold text-slate-900">Período dos Gráficos</h2>
            <span className="text-xs text-slate-500 font-mono hidden sm:inline">
              ({formatDateBR(effectiveStart)} a {formatDateBR(effectiveEnd)})
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {PRESET_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleSelectPreset(opt.id)}
                className={`min-h-[38px] sm:min-h-0 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                  preset === opt.id
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-end gap-3 pt-1 border-t border-slate-100">
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">Data inicial</label>
            <input
              type="date"
              value={effectiveStart}
              onChange={(e) => handleCustomDateChange('start', e.target.value)}
              className="w-full sm:w-auto min-h-[42px] sm:min-h-0 px-2.5 py-1.5 text-sm sm:text-xs font-mono bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">Data final</label>
            <input
              type="date"
              value={effectiveEnd}
              onChange={(e) => handleCustomDateChange('end', e.target.value)}
              className="w-full sm:w-auto min-h-[42px] sm:min-h-0 px-2.5 py-1.5 text-sm sm:text-xs font-mono bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>
          <div className="col-span-2 sm:ml-auto text-left sm:text-right">
            <span className="block text-[11px] text-slate-500">Vendas no período</span>
            <span className="text-sm font-bold font-mono tabular-nums text-slate-900">
              {formatBRL(periodTotalSalesCents)}
            </span>
            <span className="text-xs text-slate-500 ml-1.5">
              ({periodTotalSalesCount} {periodTotalSalesCount === 1 ? 'venda' : 'vendas'})
            </span>
          </div>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Chart 1: Monthly Sales */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col justify-between space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-slate-700 shrink-0" />
                <h3 className="text-sm font-semibold text-slate-900">Vendas por Mês</h3>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                {preset === '12m'
                  ? 'Últimos 12 meses'
                  : preset === 'current_month'
                    ? 'Mês atual'
                    : 'Período escolhido'}{' '}
                · toque em um mês para detalhar
              </p>
            </div>
            {inspectedSalesMonth && (
              <div className="text-right">
                <span className="block text-[11px] text-slate-500">{inspectedSalesMonth.fullLabel}</span>
                <span className="text-sm font-bold font-mono tabular-nums text-slate-900">
                  {formatBRL(inspectedSalesMonth.totalCents)}
                </span>
                <span className="text-[11px] text-slate-500 ml-1">
                  ({inspectedSalesMonth.salesCount})
                </span>
              </div>
            )}
          </div>

          {periodTotalSalesCount === 0 ? (
            <div className="h-44 flex items-center justify-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-lg">
              Nenhuma venda ativa no período selecionado.
            </div>
          ) : (
            <div className="overflow-x-auto pb-1">
              <div
                className="flex items-end gap-1.5 sm:gap-2 h-44 pt-4 px-1 border-b border-slate-200"
                style={{ minWidth: monthlySales.length > 8 ? `${monthlySales.length * 42}px` : undefined }}
              >
                {monthlySales.map((point) => {
                  const pct = point.totalCents > 0 ? Math.max(4, Math.round((point.totalCents / maxMonthlyCents) * 100)) : 0;
                  const isActive = inspectedSalesMonth?.monthKey === point.monthKey;
                  return (
                    <button
                      key={point.monthKey}
                      type="button"
                      onClick={() => setActiveSalesMonth(point.monthKey)}
                      onMouseEnter={() => setActiveSalesMonth(point.monthKey)}
                      aria-label={`${point.fullLabel}: ${formatBRL(point.totalCents)}`}
                      className="flex-1 min-w-[30px] h-full flex flex-col justify-end items-center group focus:outline-none"
                    >
                      <div className="w-full flex-1 flex items-end justify-center px-0.5">
                        <div
                          className={`w-full max-w-[34px] rounded-t transition-colors ${
                            point.totalCents === 0
                              ? 'bg-slate-100 h-1'
                              : isActive
                                ? 'bg-slate-900'
                                : 'bg-slate-700/80 group-hover:bg-slate-900'
                          }`}
                          style={point.totalCents > 0 ? { height: `${pct}%` } : undefined}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
              <div
                className="flex items-center gap-1.5 sm:gap-2 px-1 pt-1.5"
                style={{ minWidth: monthlySales.length > 8 ? `${monthlySales.length * 42}px` : undefined }}
              >
                {monthlySales.map((point) => {
                  const isActive = inspectedSalesMonth?.monthKey === point.monthKey;
                  return (
                    <span
                      key={point.monthKey}
                      className={`flex-1 min-w-[30px] text-center text-[10px] font-mono truncate ${
                        isActive ? 'font-bold text-slate-900' : 'text-slate-500'
                      }`}
                    >
                      {point.label}
                    </span>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Chart 2: Quantity Sold by Item */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col justify-between space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <Package className="w-4 h-4 text-slate-700 shrink-0" />
                <h3 className="text-sm font-semibold text-slate-900">Quantidade por Item Vendido</h3>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                {itemChartScope === 'current_month'
                  ? `Mês atual (${formatDateBR(currentMonthRange.startDate)} a ${formatDateBR(currentMonthRange.endDate)})`
                  : `Período escolhido (${formatDateBR(effectiveStart)} a ${formatDateBR(effectiveEnd)})`}
              </p>
            </div>

            <div className="inline-flex items-center p-0.5 bg-slate-100 rounded-lg shrink-0">
              <button
                type="button"
                onClick={() => setItemChartScope('current_month')}
                className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap ${
                  itemChartScope === 'current_month'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Mês atual
              </button>
              <button
                type="button"
                onClick={() => setItemChartScope('period')}
                className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap ${
                  itemChartScope === 'period'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Período
              </button>
            </div>
          </div>

          {visibleItems.length === 0 ? (
            <div className="h-44 flex items-center justify-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-lg">
              Nenhum item vendido no intervalo selecionado.
            </div>
          ) : (
            <div className="space-y-2.5">
              {visibleItems.map((item) => {
                const widthPct = Math.max(4, Math.round((item.totalQuantity / maxItemQty) * 100));
                return (
                  <div key={item.key} className="space-y-1">
                    <div className="flex items-baseline justify-between gap-2 text-xs">
                      <span className="font-medium text-slate-800 truncate">{item.name}</span>
                      <span className="font-mono tabular-nums text-slate-700 shrink-0">
                        <strong className="text-slate-900">
                          {formatQuantityBR(item.totalQuantity)} {item.unit}
                        </strong>
                        <span className="text-slate-400 mx-1">·</span>
                        {formatBRL(item.totalCents)}
                      </span>
                    </div>
                    <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-emerald-600 rounded-full transition-all"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
