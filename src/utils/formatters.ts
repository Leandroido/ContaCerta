import { BLUEPRINT_LIMITS } from '@/src/utils/constants';
import type { MeasureUnit } from '@/src/types/ledger';

export function formatBRL(cents: number): string {
  const safeCents = Number.isFinite(cents) ? Math.round(cents) : 0;
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(safeCents / 100);
}

/**
 * Formats an ingredient's normalized unit price cleanly (supports sub-cent costs like R$ 0,005 / g).
 */
export function formatIngredientNormalizedCost(
  packagePriceCents: number,
  packageQuantity: number,
  unit: MeasureUnit
): string {
  if (!Number.isFinite(packageQuantity) || packageQuantity <= 0 || !Number.isFinite(packagePriceCents)) {
    return '—';
  }
  const perUnitBRL = packagePriceCents / 100 / packageQuantity;
  const digits = perUnitBRL > 0 && perUnitBRL < 0.05 ? 4 : 2;
  const formatted = new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: digits,
  }).format(perUnitBRL);
  return `${formatted} / ${unit}`;
}

/**
 * Parses a Brazilian or standard decimal string (e.g. "1.250,50", "45,90", "45.90")
 * into integer cents. Returns null if invalid or negative.
 */
export function parseBRLToCents(raw: string): number | null {
  const cleaned = raw.replace(/R\$/gi, '').replace(/\s+/g, '').trim();
  if (!cleaned) return null;

  let normalized = cleaned;
  if (cleaned.includes(',') && cleaned.includes('.')) {
    normalized = cleaned.replace(/\./g, '').replace(',', '.');
  } else if (cleaned.includes(',')) {
    normalized = cleaned.replace(',', '.');
  }

  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) {
    return null;
  }

  const parsed = Number(normalized);
  if (!Number.isFinite(parsed) || parsed < 0) {
    return null;
  }

  return Math.round(parsed * 100);
}

export function parsePositiveQuantity(raw: string): number | null {
  const cleaned = raw.replace(/\s+/g, '').replace(',', '.').trim();
  if (!cleaned || !/^\d+(\.\d{1,4})?$/.test(cleaned)) {
    return null;
  }
  const parsed = Number(cleaned);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return null;
  }
  return parsed;
}

export function centsToInputString(cents: number): string {
  const safe = Number.isFinite(cents) ? Math.max(0, Math.round(cents)) : 0;
  return (safe / 100).toFixed(2).replace('.', ',');
}

export function calculateLineSubtotalCents(quantity: number, unitPriceCents: number): number {
  if (!Number.isFinite(quantity) || quantity <= 0 || !Number.isFinite(unitPriceCents) || unitPriceCents < 0) {
    return 0;
  }
  return Math.round(quantity * Math.round(unitPriceCents));
}

export function getTodayISODate(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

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

export function getFirstDayOfNextMonthISO(isoDate: string): string {
  const base = BLUEPRINT_LIMITS.ISO_DATE_PATTERN.test(isoDate) ? isoDate : getTodayISODate();
  const [y, m] = base.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m, 1));
  const year = dt.getUTCFullYear();
  const month = String(dt.getUTCMonth() + 1).padStart(2, '0');
  return `${year}-${month}-01`;
}

export function formatDateBR(isoDate: string | null | undefined): string {
  if (!isoDate || !BLUEPRINT_LIMITS.ISO_DATE_PATTERN.test(isoDate)) {
    return '—';
  }
  const [year, month, day] = isoDate.split('-');
  return `${day}/${month}/${year}`;
}

export function getGreetingByHour(now: Date = new Date()): 'Bom dia' | 'Boa tarde' | 'Boa noite' {
  const hour = now.getHours();
  if (hour >= 5 && hour < 12) return 'Bom dia';
  if (hour >= 12 && hour < 18) return 'Boa tarde';
  return 'Boa noite';
}
