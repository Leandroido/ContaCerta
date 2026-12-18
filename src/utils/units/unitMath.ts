import { VALID_MEASURE_UNITS } from '@/src/utils/constants';
import {
  buildCustomUnitSpecMap,
  isValidMeasureUnit,
  UNIT_CONVERSION_FAMILY,
  type CustomUnitConversionSpec,
} from '@/src/utils/units/unitBasics';
import type { MeasureUnit } from '@/src/types/ledger';

function resolveUnitMeta(
  unit: string,
  customUnitsMap: Map<string, CustomUnitConversionSpec>,
  visited: Set<string> = new Set()
): { family: string; factorToBase: number } | null {
  if (!isValidMeasureUnit(unit)) return null;
  const normalized = unit.trim().toLowerCase();
  const fallback = UNIT_CONVERSION_FAMILY[normalized] ?? { family: `custom:${normalized}`, factorToBase: 1 };
  if (visited.has(normalized)) return fallback;

  const spec = customUnitsMap.get(normalized);
  const qty = spec?.conversionQuantity;
  const baseCode = typeof spec?.conversionBaseUnit === 'string' ? spec.conversionBaseUnit.trim().toLowerCase() : '';
  if (typeof qty === 'number' && Number.isFinite(qty) && qty > 0 && baseCode && baseCode !== normalized && isValidMeasureUnit(baseCode)) {
    const nextVisited = new Set(visited);
    nextVisited.add(normalized);
    const baseMeta = resolveUnitMeta(baseCode, customUnitsMap, nextVisited);
    if (baseMeta) return { family: baseMeta.family, factorToBase: qty * baseMeta.factorToBase };
  }
  return fallback;
}

/**
 * Lista todas as unidades compatíveis com a medida informada, considerando conversões nativas
 * (`g <-> kg`, `ml <-> lt`) e fatores personalizados cadastrados pela empresa.
 */
export function getCompatibleUnits(
  unit: MeasureUnit,
  customUnits: ReadonlyArray<CustomUnitConversionSpec> = []
): MeasureUnit[] {
  const specMap = buildCustomUnitSpecMap(customUnits);
  const targetMeta = resolveUnitMeta(unit, specMap);
  if (!targetMeta) return [unit];

  const seen = new Set<string>();
  const compatible: MeasureUnit[] = [];

  const pushIfCompatible = (rawCandidate: string) => {
    const trimmed = rawCandidate.trim();
    const key = trimmed.toLowerCase();
    if (!trimmed || seen.has(key)) return;
    const candMeta = resolveUnitMeta(trimmed, specMap);
    if (candMeta && candMeta.family === targetMeta.family) {
      seen.add(key);
      compatible.push(trimmed);
    }
  };

  for (const builtIn of VALID_MEASURE_UNITS) pushIfCompatible(builtIn);
  for (const custom of customUnits) pushIfCompatible(custom.code);
  pushIfCompatible(unit);

  return compatible.length > 0 ? compatible : [unit];
}

/** Verifica se duas unidades compartilham a mesma família direta ou via conversão cadastrada. */
export function areUnitsCompatible(
  unitA: string,
  unitB: string,
  customUnits: ReadonlyArray<CustomUnitConversionSpec> = []
): boolean {
  const specMap = buildCustomUnitSpecMap(customUnits);
  const metaA = resolveUnitMeta(unitA, specMap);
  const metaB = resolveUnitMeta(unitB, specMap);
  if (!metaA || !metaB) return false;
  return metaA.family === metaB.family;
}

/** Converte uma quantidade entre unidades compatíveis (nativas ou equivalências personalizadas). */
export function convertQuantityBetweenUnits(
  quantity: number,
  fromUnit: string,
  toUnit: string,
  customUnits: ReadonlyArray<CustomUnitConversionSpec> = []
): number | null {
  if (!Number.isFinite(quantity) || quantity < 0) return null;
  const specMap = buildCustomUnitSpecMap(customUnits);
  const fromMeta = resolveUnitMeta(fromUnit, specMap);
  const toMeta = resolveUnitMeta(toUnit, specMap);
  if (!fromMeta || !toMeta || fromMeta.family !== toMeta.family) return null;
  if (fromUnit.trim().toLowerCase() === toUnit.trim().toLowerCase()) return quantity;
  return (quantity * fromMeta.factorToBase) / toMeta.factorToBase;
}
