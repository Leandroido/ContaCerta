/**
 * Utilitários puros de datas e formatação para séries históricas e resumos de compra de ingredientes.
 */
import { addDaysISO, formatBRL, formatDateBR } from '@/src/utils/formatters';
import type { MeasureUnit } from '@/src/types/ledger';
import type { IngredientHistoryChartMode } from '@/src/utils/ingredients/ingredientAnalyticsTypes';

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/** Subtrai uma quantidade de meses de uma data ISO `YYYY-MM-DD`, ajustando o último dia do mês. */
export function subtractMonthsISO(isoDate: string, monthsBack: number): string {
  const [yStr, mStr, dStr] = isoDate.split('-');
  const year = Number(yStr) || new Date().getFullYear();
  const month = Math.min(12, Math.max(1, Number(mStr) || 1));
  const day = Math.min(31, Math.max(1, Number(dStr) || 1));

  const zeroIndexed = year * 12 + (month - 1) - monthsBack;
  const targetYear = Math.floor(zeroIndexed / 12);
  const targetMonth = ((zeroIndexed % 12) + 12) % 12 + 1;
  const lastDayOfTarget = new Date(Date.UTC(targetYear, targetMonth, 0)).getUTCDate();
  const clampedDay = Math.min(day, lastDayOfTarget);

  return `${targetYear}-${pad2(targetMonth)}-${pad2(clampedDay)}`;
}

/** Calcula o intervalo inicial e final em ISO para os modos fixos de 3, 6 ou 12 meses. */
export function getIngredientHistoryPeriodRange(
  mode: Exclude<IngredientHistoryChartMode, 'last6' | 'all' | 'custom'>,
  todayIso: string
): { startDate: string; endDate: string } {
  const months = mode === '3m' ? 3 : mode === '6m' ? 6 : 12;
  return {
    startDate: subtractMonthsISO(todayIso, months),
    endDate: todayIso,
  };
}

/** Formata custo unitário em centavos por unidade (4 casas para valores menores que R$ 1,00). */
export function formatUnitCostCentsBRL(costCents: number, unit: MeasureUnit): string {
  const value = costCents / 100;
  const abs = Math.abs(value);
  const fractionDigits = abs > 0 && abs < 1 ? 4 : 2;
  const formatted = new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: fractionDigits,
  }).format(value);
  return `${formatted}/${unit}`;
}

/** Formata data ISO no padrão curto `DD/MM` para rótulos do eixo X do gráfico. */
export function formatHistoryAxisDateBR(isoDate: string): string {
  if (!isoDate || isoDate.length < 10) return formatDateBR(isoDate);
  const [, m, d] = isoDate.split('-');
  return `${d}/${m}`;
}

/** Sugere data inicial padrão (90 dias antes de hoje) para o filtro personalizado. */
export function getSuggestedCustomStartDate(todayIso: string): string {
  return addDaysISO(todayIso, -90);
}

/** Formata variação percentual com sinal explícito (`+`, `-`) e vírgula decimal. */
export function formatSignedPercentBR(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return '—';
  if (Math.abs(value) < 0.05) return '0,0%';
  return `${value > 0 ? '+' : ''}${value.toFixed(1).replace('.', ',')}%`;
}

/** Formata texto compacto de contagem de itens e valor total da compra em lote. */
export function formatPurchaseSummaryPreview(lineCount: number, totalCents: number): string {
  const itemLabel = lineCount === 1 ? '1 item' : `${lineCount} itens`;
  return `${itemLabel} · Total ${formatBRL(totalCents)}`;
}
