import { BLUEPRINT_LIMITS } from '@/src/utils/constants';
import { addDaysISO, formatBRL, formatDateBR } from '@/src/utils/formatters';
import {
  convertQuantityBetweenUnits,
  type CustomUnitConversionSpec,
  getCompatibleUnits,
  hasWorkspaceBasicUnitsInDb,
  isValidMeasureUnit,
} from '@/src/utils/unitConversion';
import type {
  CustomUnit,
  Ingredient,
  IngredientPriceHistoryEntry,
  MeasureUnit,
  RecipeItem,
} from '@/src/types/ledger';

export type IngredientHistoryChartMode = 'last6' | '3m' | '6m' | '12m' | 'all' | 'custom';

export interface IngredientPurchaseLineInput {
  ingredientId: string;
  packageQuantity: number;
  unit: MeasureUnit;
  packagePriceCents: number;
  notes?: string;
}

export interface IngredientPurchaseInput {
  purchaseDate: string;
  supplierOrNotes: string;
  items: IngredientPurchaseLineInput[];
}

export interface NormalizedIngredientPurchaseLine {
  ingredientId: string;
  ingredient: Ingredient;
  packageQuantity: number;
  unit: MeasureUnit;
  packagePriceCents: number;
  historyNotes: string;
}

export interface ChartPricePoint {
  entry: IngredientPriceHistoryEntry;
  normalizedUnitCostCents: number;
  unitLabel: MeasureUnit;
  deltaPercentVsPrev: number | null;
  deltaCentsVsPrev: number | null;
}

export interface IngredientPriceChartSeries {
  points: ChartPricePoint[];
  targetUnit: MeasureUnit;
  totalMatchingEntries: number;
  periodStartDate: string | null;
  periodEndDate: string | null;
  minCostCents: number | null;
  maxCostCents: number | null;
  avgCostCents: number | null;
  latestCostCents: number | null;
  periodVariationPercent: number | null;
  periodVariationCents: number | null;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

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

export function computeNormalizedUnitCostCents(
  packagePriceCents: number,
  packageQuantity: number,
  entryUnit: MeasureUnit,
  targetUnit: MeasureUnit,
  customUnits: ReadonlyArray<CustomUnitConversionSpec> = []
): number | null {
  if (!Number.isFinite(packagePriceCents) || packagePriceCents < 0) return null;
  if (!Number.isFinite(packageQuantity) || packageQuantity <= 0) return null;

  const convertedQty = convertQuantityBetweenUnits(packageQuantity, entryUnit, targetUnit, customUnits);
  if (convertedQty === null || convertedQty <= 0) return null;

  return Math.round((packagePriceCents / convertedQty) * 100) / 100;
}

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

export function buildIngredientPriceChartSeries(
  entries: IngredientPriceHistoryEntry[],
  targetUnit: MeasureUnit,
  options: {
    mode: IngredientHistoryChartMode;
    customStartDate?: string;
    customEndDate?: string;
    todayIso: string;
    lastPurchasesLimit?: number;
    customUnits?: ReadonlyArray<CustomUnitConversionSpec>;
  }
): IngredientPriceChartSeries {
  const limit = Math.max(1, options.lastPurchasesLimit ?? 6);
  const customUnits = options.customUnits ?? [];
  const sortedNewestFirst = [...entries].sort(
    (a, b) => b.recordedDate.localeCompare(a.recordedDate) || b.createdAtMs - a.createdAtMs
  );

  let periodStartDate: string | null = null;
  let periodEndDate: string | null = null;
  let scopedNewestFirst: IngredientPriceHistoryEntry[];

  if (options.mode === 'last6') {
    scopedNewestFirst = sortedNewestFirst.slice(0, limit);
  } else if (options.mode === 'all') {
    scopedNewestFirst = sortedNewestFirst;
  } else if (options.mode === 'custom') {
    const rawStart = options.customStartDate?.trim() || '';
    const rawEnd = options.customEndDate?.trim() || '';
    if (rawStart && rawEnd && rawStart > rawEnd) {
      periodStartDate = rawEnd;
      periodEndDate = rawStart;
    } else {
      periodStartDate = rawStart || null;
      periodEndDate = rawEnd || null;
    }
    scopedNewestFirst = sortedNewestFirst.filter((entry) => {
      if (periodStartDate && entry.recordedDate < periodStartDate) return false;
      if (periodEndDate && entry.recordedDate > periodEndDate) return false;
      return true;
    });
  } else {
    const range = getIngredientHistoryPeriodRange(options.mode, options.todayIso);
    periodStartDate = range.startDate;
    periodEndDate = range.endDate;
    scopedNewestFirst = sortedNewestFirst.filter(
      (entry) => entry.recordedDate >= range.startDate && entry.recordedDate <= range.endDate
    );
  }

  const chronological = [...scopedNewestFirst].reverse();
  const points: ChartPricePoint[] = [];

  for (const entry of chronological) {
    const normalizedToTarget = computeNormalizedUnitCostCents(
      entry.packagePriceCents,
      entry.packageQuantity,
      entry.unit,
      targetUnit,
      customUnits
    );
    const fallbackCost =
      entry.packageQuantity > 0
        ? Math.round((entry.packagePriceCents / entry.packageQuantity) * 100) / 100
        : 0;
    const normalizedUnitCostCents = normalizedToTarget ?? fallbackCost;
    const unitLabel = normalizedToTarget !== null ? targetUnit : entry.unit;

    const prevPoint = points.length > 0 ? points[points.length - 1] : null;
    let deltaPercentVsPrev: number | null = null;
    let deltaCentsVsPrev: number | null = null;

    if (prevPoint && prevPoint.unitLabel === unitLabel) {
      deltaCentsVsPrev = Math.round((normalizedUnitCostCents - prevPoint.normalizedUnitCostCents) * 100) / 100;
      if (prevPoint.normalizedUnitCostCents > 0) {
        deltaPercentVsPrev =
          ((normalizedUnitCostCents - prevPoint.normalizedUnitCostCents) / prevPoint.normalizedUnitCostCents) * 100;
      }
    }

    points.push({
      entry,
      normalizedUnitCostCents,
      unitLabel,
      deltaPercentVsPrev,
      deltaCentsVsPrev,
    });
  }

  if (points.length === 0) {
    return {
      points: [],
      targetUnit,
      totalMatchingEntries: 0,
      periodStartDate,
      periodEndDate,
      minCostCents: null,
      maxCostCents: null,
      avgCostCents: null,
      latestCostCents: null,
      periodVariationPercent: null,
      periodVariationCents: null,
    };
  }

  const costs = points.map((p) => p.normalizedUnitCostCents);
  const minCostCents = Math.min(...costs);
  const maxCostCents = Math.max(...costs);
  const avgCostCents = Math.round((costs.reduce((sum, c) => sum + c, 0) / costs.length) * 100) / 100;
  const firstPoint = points[0];
  const lastPoint = points[points.length - 1];
  const latestCostCents = lastPoint.normalizedUnitCostCents;

  let periodVariationPercent: number | null = null;
  let periodVariationCents: number | null = null;
  if (points.length >= 2 && firstPoint.unitLabel === lastPoint.unitLabel) {
    periodVariationCents =
      Math.round((lastPoint.normalizedUnitCostCents - firstPoint.normalizedUnitCostCents) * 100) / 100;
    if (firstPoint.normalizedUnitCostCents > 0) {
      periodVariationPercent =
        ((lastPoint.normalizedUnitCostCents - firstPoint.normalizedUnitCostCents) /
          firstPoint.normalizedUnitCostCents) *
        100;
    }
  }

  return {
    points,
    targetUnit,
    totalMatchingEntries: points.length,
    periodStartDate,
    periodEndDate,
    minCostCents,
    maxCostCents,
    avgCostCents,
    latestCostCents,
    periodVariationPercent,
    periodVariationCents,
  };
}

export function buildBulkPurchaseHistoryNote(supplierOrNotes: string, itemNotes?: string): string {
  const header = supplierOrNotes.trim();
  const itemExtra = (itemNotes ?? '').trim();
  let combined = 'Entrada de compra';
  if (header && itemExtra) {
    combined = `Compra (${header}) — ${itemExtra}`;
  } else if (header) {
    combined = `Compra — ${header}`;
  } else if (itemExtra) {
    combined = `Compra — ${itemExtra}`;
  }
  return combined.slice(0, BLUEPRINT_LIMITS.INGREDIENT_NOTES_MAX);
}

export function getAllowedUnitsForIngredientPurchase(
  ingredient: Ingredient,
  recipeItems: RecipeItem[],
  customUnits: CustomUnit[] = []
): MeasureUnit[] {
  const hasRecipes = recipeItems.some((r) => r.ingredientId === ingredient.id);
  if (hasRecipes) {
    return getCompatibleUnits(ingredient.unit, customUnits);
  }
  const hasDbUnits = hasWorkspaceBasicUnitsInDb(customUnits);
  const allowed: MeasureUnit[] = hasDbUnits
    ? []
    : ['kg', 'g', 'lt', 'ml', 'un', 'cx', 'pct', 'm', 'par'];
  const seen = new Set(allowed.map((u) => u.toLowerCase()));
  for (const custom of customUnits) {
    const code = custom.code.trim();
    if (code && !seen.has(code.toLowerCase())) {
      seen.add(code.toLowerCase());
      allowed.push(code);
    }
  }
  if (!seen.has(ingredient.unit.toLowerCase())) {
    allowed.push(ingredient.unit);
  }
  return allowed;
}

export function validateBulkIngredientPurchase(
  input: IngredientPurchaseInput,
  ingredientsById: Map<string, Ingredient>,
  recipeItems: RecipeItem[],
  customUnits: ReadonlyArray<CustomUnitConversionSpec> = []
): {
  valid: boolean;
  errors: string[];
  normalizedLines: NormalizedIngredientPurchaseLine[];
  totalSpentCents: number;
  purchaseDate: string;
} {
  const errors: string[] = [];
  const purchaseDate = input.purchaseDate.trim();
  if (!BLUEPRINT_LIMITS.ISO_DATE_PATTERN.test(purchaseDate)) {
    errors.push('Informe uma data da compra válida.');
  }

  if (!input.items || input.items.length === 0) {
    errors.push('Adicione pelo menos um ingrediente na compra.');
  } else if (input.items.length > 60) {
    errors.push('Registre no máximo 60 ingredientes por lançamento de compra.');
  }

  const seenIngredientIds = new Set<string>();
  const normalizedLines: NormalizedIngredientPurchaseLine[] = [];
  let totalSpentCents = 0;

  for (let idx = 0; idx < (input.items?.length ?? 0); idx += 1) {
    const line = input.items[idx];
    const lineNum = idx + 1;
    const ing = ingredientsById.get(line.ingredientId);
    if (!ing) {
      errors.push(`Item ${lineNum}: selecione um ingrediente válido.`);
      continue;
    }

    if (seenIngredientIds.has(ing.id)) {
      errors.push(
        `O ingrediente "${ing.name}" foi informado mais de uma vez nesta compra. Agrupe em uma única linha.`
      );
      continue;
    }
    seenIngredientIds.add(ing.id);

    if (!isValidMeasureUnit(line.unit)) {
      errors.push(`Item ${lineNum} (${ing.name}): unidade de medida inválida.`);
      continue;
    }

    const usedInRecipes = recipeItems.some((r) => r.ingredientId === ing.id);
    if (usedInRecipes && convertQuantityBetweenUnits(1, line.unit, ing.unit, customUnits) === null) {
      errors.push(
        `"${ing.name}" está em receitas com unidade "${ing.unit}". Use uma medida compatível (${getCompatibleUnits(ing.unit, customUnits).join(', ')}).`
      );
      continue;
    }

    const cleanQty = Math.round(Number(line.packageQuantity) * 10000) / 10000;
    if (!Number.isFinite(cleanQty) || cleanQty <= 0 || cleanQty > 100000) {
      errors.push(`Item ${lineNum} (${ing.name}): quantidade comprada inválida.`);
      continue;
    }

    const cleanPriceCents = Math.round(Number(line.packagePriceCents));
    if (!Number.isFinite(cleanPriceCents) || cleanPriceCents < 0 || cleanPriceCents > 100000000) {
      errors.push(`Item ${lineNum} (${ing.name}): valor pago inválido.`);
      continue;
    }

    totalSpentCents += cleanPriceCents;
    normalizedLines.push({
      ingredientId: ing.id,
      ingredient: ing,
      packageQuantity: cleanQty,
      unit: line.unit,
      packagePriceCents: cleanPriceCents,
      historyNotes: buildBulkPurchaseHistoryNote(input.supplierOrNotes, line.notes),
    });
  }

  return {
    valid: errors.length === 0,
    errors,
    normalizedLines,
    totalSpentCents,
    purchaseDate,
  };
}

export function formatHistoryAxisDateBR(isoDate: string): string {
  if (!isoDate || isoDate.length < 10) return formatDateBR(isoDate);
  const [, m, d] = isoDate.split('-');
  return `${d}/${m}`;
}

export function getSuggestedCustomStartDate(todayIso: string): string {
  return addDaysISO(todayIso, -90);
}

export function formatSignedPercentBR(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return '—';
  if (Math.abs(value) < 0.05) return '0,0%';
  return `${value > 0 ? '+' : ''}${value.toFixed(1).replace('.', ',')}%`;
}

export function formatPurchaseSummaryPreview(lineCount: number, totalCents: number): string {
  const itemLabel = lineCount === 1 ? '1 item' : `${lineCount} itens`;
  return `${itemLabel} · Total ${formatBRL(totalCents)}`;
}
