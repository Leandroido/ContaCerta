import type { PeriodPreset } from '@/src/types/salesAnalytics';

const MONTH_SHORT_PT = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const MONTH_FULL_PT = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];

/** Paleta de cores para séries de clientes em gráficos empilhados. */
export const CUSTOMER_CHART_COLORS = [
  '#0f172a', '#059669', '#0284c7', '#d97706', '#7c3aed', '#e11d48',
];

/** Cor neutra aplicada ao agrupamento "Outros". */
export const OTHERS_COLOR = '#94a3b8';

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

function parseYearMonth(isoDate: string): { year: number; month: number } {
  const [yStr, mStr] = isoDate.split('-');
  const year = Number(yStr) || new Date().getFullYear();
  const month = Math.min(12, Math.max(1, Number(mStr) || 1));
  return { year, month };
}

function lastDayOfMonthISO(year: number, month: number): string {
  const date = new Date(Date.UTC(year, month, 0));
  return `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())}`;
}

function shiftMonth(year: number, month: number, deltaMonths: number): { year: number; month: number } {
  const zeroIndexed = year * 12 + (month - 1) + deltaMonths;
  return {
    year: Math.floor(zeroIndexed / 12),
    month: ((zeroIndexed % 12) + 12) % 12 + 1,
  };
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

/** Calcula intervalo ISO inicial e final para o preset informado. */
export function getPeriodRangeForPreset(
  preset: Exclude<PeriodPreset, 'custom'>,
  todayIso: string
): { startDate: string; endDate: string } {
  const { year, month } = parseYearMonth(todayIso);
  const endDate = lastDayOfMonthISO(year, month);
  const monthsBack = preset === 'current_month' ? 0 : preset === '3m' ? 2 : preset === '6m' ? 5 : 11;
  const startYm = shiftMonth(year, month, -monthsBack);
  return { startDate: `${startYm.year}-${pad2(startYm.month)}-01`, endDate };
}

/** Verifica se uma data ISO está dentro do intervalo informado. */
export function isDateInPeriod(dateIso: string, startDate?: string, endDate?: string): boolean {
  if (!dateIso) return false;
  if (startDate && dateIso < startDate) return false;
  if (endDate && dateIso > endDate) return false;
  return true;
}

/** Gera baldes mensais ordenados entre duas datas ISO respeitando um limite máximo. */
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
  const effectiveStart = totalMonths > maxMonths ? shiftMonth(endYm.year, endYm.month, -(maxMonths - 1)) : startYm;

  const buckets: Array<{ monthKey: string; label: string; fullLabel: string }> = [];
  let cursor = { ...effectiveStart };
  while (cursor.year < endYm.year || (cursor.year === endYm.year && cursor.month <= endYm.month)) {
    const monthKey = `${cursor.year}-${pad2(cursor.month)}`;
    buckets.push({ monthKey, ...formatMonthMeta(monthKey) });
    cursor = shiftMonth(cursor.year, cursor.month, 1);
  }
  return buckets;
}

/** Formata quantidades numéricas no padrão pt-BR com até 3 casas decimais. */
export function formatQuantityBR(quantity: number): string {
  return new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 3 }).format(quantity);
}
