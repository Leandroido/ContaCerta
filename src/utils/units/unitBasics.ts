import { BLUEPRINT_LIMITS, DEFAULT_BASIC_UNIT_ORDER } from '@/src/utils/constants';
import type { CustomUnit, MeasureUnit } from '@/src/types/ledger';

/** Famílias nativas de conversão direta suportadas pelo sistema. */
export const UNIT_CONVERSION_FAMILY: Record<string, { family: string; factorToBase: number }> = {
  g: { family: 'mass', factorToBase: 1 },
  kg: { family: 'mass', factorToBase: 1000 },
  ml: { family: 'volume', factorToBase: 1 },
  lt: { family: 'volume', factorToBase: 1000 },
  un: { family: 'un', factorToBase: 1 },
  pct: { family: 'pct', factorToBase: 1 },
  cx: { family: 'cx', factorToBase: 1 },
  m: { family: 'm', factorToBase: 1 },
  par: { family: 'par', factorToBase: 1 },
};

/** Subconjunto mínimo de uma unidade necessária para resolver conversões entre medidas. */
export type CustomUnitConversionSpec = Pick<CustomUnit, 'code' | 'conversionQuantity' | 'conversionBaseUnit'>;

/** Normaliza a sigla de unidade removendo espaços e respeitando o limite do schema. */
export function normalizeCustomUnitCode(raw: string): string {
  return raw.trim().replace(/\s+/g, '').toLowerCase().slice(0, BLUEPRINT_LIMITS.PRODUCT_UNIT_MAX);
}

/** Valida se o texto representa uma sigla de unidade de medida válida. */
export function isValidMeasureUnit(unit: string): unit is MeasureUnit {
  if (typeof unit !== 'string') return false;
  const trimmed = unit.trim();
  return trimmed.length >= 1 && trimmed.length <= BLUEPRINT_LIMITS.PRODUCT_UNIT_MAX && /^\S+$/.test(trimmed);
}

/** Indica se a empresa já possui unidades básicas cadastradas na coleção `/customUnits` do banco. */
export function hasWorkspaceBasicUnitsInDb(customUnits: ReadonlyArray<Pick<CustomUnit, 'code'>> = []): boolean {
  return customUnits.some((u) => DEFAULT_BASIC_UNIT_ORDER.has(u.code.trim().toLowerCase()));
}

/** Formata o resumo legível da equivalência de uma unidade cadastrada (ex.: `1 cx = 12 un`). */
export function formatUnitConversionSummary(unit: CustomUnitConversionSpec): string | null {
  if (
    !unit.conversionQuantity ||
    !Number.isFinite(unit.conversionQuantity) ||
    unit.conversionQuantity <= 0 ||
    !unit.conversionBaseUnit?.trim()
  ) {
    return null;
  }
  const qtyText = String(Math.round(unit.conversionQuantity * 10000) / 10000).replace('.', ',');
  return `1 ${unit.code} = ${qtyText} ${unit.conversionBaseUnit}`;
}

/** Indexa especificações de unidades por sigla em minúsculas para resolução de conversão. */
export function buildCustomUnitSpecMap(
  customUnits: ReadonlyArray<CustomUnitConversionSpec> = []
): Map<string, CustomUnitConversionSpec> {
  const map = new Map<string, CustomUnitConversionSpec>();
  for (const unit of customUnits) {
    const code = unit.code.trim().toLowerCase();
    if (code) map.set(code, unit);
  }
  return map;
}
