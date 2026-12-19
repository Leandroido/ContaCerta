/**
 * Funções puras de formatação e parsing monetário em centavos (`*Cents`) e quantidades.
 */
import type { MeasureUnit } from '@/src/types/ledger';

export {
  addDaysISO,
  formatDateBR,
  getFirstDayOfNextMonthISO,
  getGreetingByHour,
  getTodayISODate,
} from '@/src/utils/dateFormatters';

/** Formata um valor inteiro em centavos para moeda brasileira (`R$ 0,00`). */
export function formatBRL(cents: number): string {
  const safeCents = Number.isFinite(cents) ? Math.round(cents) : 0;
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(safeCents / 100);
}

/**
 * Formata o custo unitário normalizado de um ingrediente (suporta frações de centavo, ex.: `R$ 0,005 / g`).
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
 * Converte texto monetário brasileiro ou padrão (ex.: `"1.250,50"`, `"45,90"`) em centavos inteiros.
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

/** Converte entrada numérica textual positiva com até 4 casas decimais. */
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

/** Converte valor inteiro em centavos para texto editável em inputs (`"12,50"`). */
export function centsToInputString(cents: number): string {
  const safe = Number.isFinite(cents) ? Math.max(0, Math.round(cents)) : 0;
  return (safe / 100).toFixed(2).replace('.', ',');
}

/** Calcula o subtotal inteiro em centavos de uma linha de item (`quantidade * preçoUnitário`). */
export function calculateLineSubtotalCents(quantity: number, unitPriceCents: number): number {
  if (!Number.isFinite(quantity) || quantity <= 0 || !Number.isFinite(unitPriceCents) || unitPriceCents < 0) {
    return 0;
  }
  return Math.round(quantity * Math.round(unitPriceCents));
}
