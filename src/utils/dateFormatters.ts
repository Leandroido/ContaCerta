/**
 * Funções puras de formatação, cálculo e manipulação de datas de negócio no padrão ISO `YYYY-MM-DD`.
 */
import { BLUEPRINT_LIMITS } from '@/src/utils/blueprintLimits';

/** Retorna a data atual (ou informada) no formato ISO `YYYY-MM-DD`. */
export function getTodayISODate(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Soma ou subtrai dias em UTC sobre uma data ISO `YYYY-MM-DD`. */
export function addDaysISO(isoDate: string, days: number): string {
  if (!BLUEPRINT_LIMITS.ISO_DATE_PATTERN.test(isoDate)) {
    return getTodayISODate();
  }
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  const year = dt.getUTCFullYear();
  const month = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const day = String(dt.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Calcula o primeiro dia do mês seguinte em formato ISO `YYYY-MM-DD`. */
export function getFirstDayOfNextMonthISO(isoDate: string): string {
  const base = BLUEPRINT_LIMITS.ISO_DATE_PATTERN.test(isoDate) ? isoDate : getTodayISODate();
  const [y, m] = base.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m, 1));
  const year = dt.getUTCFullYear();
  const month = String(dt.getUTCMonth() + 1).padStart(2, '0');
  return `${year}-${month}-01`;
}

/** Formata data ISO `YYYY-MM-DD` para exibição brasileira `DD/MM/AAAA`. */
export function formatDateBR(isoDate: string | null | undefined): string {
  if (!isoDate || !BLUEPRINT_LIMITS.ISO_DATE_PATTERN.test(isoDate)) {
    return '—';
  }
  const [year, month, day] = isoDate.split('-');
  return `${day}/${month}/${year}`;
}

/** Retorna saudação adequada ao horário local do usuário. */
export function getGreetingByHour(now: Date = new Date()): 'Bom dia' | 'Boa tarde' | 'Boa noite' {
  const hour = now.getHours();
  if (hour >= 5 && hour < 12) return 'Bom dia';
  if (hour >= 12 && hour < 18) return 'Boa tarde';
  return 'Boa noite';
}
