import {
  BLUEPRINT_LIMITS,
  DEFAULT_BASIC_UNIT_ORDER,
  VALID_MEASURE_UNITS,
} from '@/src/utils/constants';
import type { CustomUnit, CustomUnitInput, MeasureUnit, UnitOption } from '@/src/types/ledger';

const UNIT_CONVERSION_FAMILY: Record<string, { family: string; factorToBase: number }> = {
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

export function normalizeCustomUnitCode(raw: string): string {
  return raw.trim().replace(/\s+/g, '').toLowerCase().slice(0, BLUEPRINT_LIMITS.PRODUCT_UNIT_MAX);
}

export function isValidMeasureUnit(unit: string): unit is MeasureUnit {
  if (typeof unit !== 'string') return false;
  const trimmed = unit.trim();
  return trimmed.length >= 1 && trimmed.length <= BLUEPRINT_LIMITS.PRODUCT_UNIT_MAX && /^\S+$/.test(trimmed);
}

/** Indica se a empresa já possui unidades básicas cadastradas na coleção `/customUnits` do banco. */
export function hasWorkspaceBasicUnitsInDb(customUnits: ReadonlyArray<Pick<CustomUnit, 'code'>> = []): boolean {
  return customUnits.some((u) => DEFAULT_BASIC_UNIT_ORDER.has(u.code.trim().toLowerCase()));
}

/**
 * Verifica se configurar `unitCode -> targetBaseCode` geraria referência circular
 * na cadeia de conversões entre unidades cadastradas.
 */
export function wouldCreateUnitConversionCycle(
  unitCode: string,
  targetBaseCode: string,
  existingCustomUnits: ReadonlyArray<CustomUnitConversionSpec> = []
): boolean {
  const start = normalizeCustomUnitCode(unitCode);
  const firstTarget = normalizeCustomUnitCode(targetBaseCode);
  if (!start || !firstTarget) return false;
  if (start === firstTarget) return true;

  const byCode = new Map<string, CustomUnitConversionSpec>();
  for (const unit of existingCustomUnits) {
    const normalized = normalizeCustomUnitCode(unit.code);
    if (normalized) byCode.set(normalized, unit);
  }

  let cursor: string | undefined = firstTarget;
  const visited = new Set<string>([start]);
  while (cursor) {
    if (visited.has(cursor)) {
      return true;
    }
    visited.add(cursor);
    const unitSpec = byCode.get(cursor);
    const nextBase = unitSpec?.conversionBaseUnit ? normalizeCustomUnitCode(unitSpec.conversionBaseUnit) : '';
    if (!nextBase || !(unitSpec?.conversionQuantity && unitSpec.conversionQuantity > 0)) {
      break;
    }
    cursor = nextBase;
  }

  return false;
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

/**
 * Valida uma unidade de medida (básica ou personalizada) e sua equivalência opcional
 * (ex.: `1 cx = 12 un`) no banco, aceitando edição via `ignoreUnitId`.
 */
export function validateCustomUnitInput(
  input: CustomUnitInput,
  existingCustomUnits: CustomUnit[] = [],
  ignoreUnitId?: string
): {
  valid: boolean;
  errors: string[];
  sanitized: {
    code: string;
    label: string;
    conversionQuantity?: number;
    conversionBaseUnit?: MeasureUnit;
  };
} {
  const errors: string[] = [];
  const code = normalizeCustomUnitCode(input.code ?? '');
  const rawLabel = (input.label ?? '').trim().slice(0, 40);
  const label = rawLabel || code;

  if (!code || !/^\S+$/.test(code)) {
    errors.push('Informe a sigla da unidade (sem espaços, ex.: un, kg, dz, bdj).');
  } else if (code.length > BLUEPRINT_LIMITS.PRODUCT_UNIT_MAX) {
    errors.push(`A sigla deve ter no máximo ${BLUEPRINT_LIMITS.PRODUCT_UNIT_MAX} caracteres.`);
  }

  const customExists = existingCustomUnits.some(
    (u) => u.id !== ignoreUnitId && u.code.trim().toLowerCase() === code
  );

  if (code && customExists) {
    errors.push(`A unidade "${code}" já está cadastrada no banco.`);
  }

  const rawBaseUnit = typeof input.conversionBaseUnit === 'string' ? normalizeCustomUnitCode(input.conversionBaseUnit) : '';
  const hasQtyProvided = input.conversionQuantity !== undefined;
  const hasBaseProvided = rawBaseUnit.length > 0;
  let sanitizedQty: number | undefined;
  let sanitizedBase: MeasureUnit | undefined;

  if (hasQtyProvided || hasBaseProvided) {
    const parsedQty =
      typeof input.conversionQuantity === 'number' && Number.isFinite(input.conversionQuantity)
        ? Math.round(input.conversionQuantity * 10000) / 10000
        : NaN;
    if (!Number.isFinite(parsedQty) || parsedQty <= 0 || parsedQty > BLUEPRINT_LIMITS.UNIT_CONVERSION_QTY_MAX) {
      errors.push('Informe uma quantidade equivalente maior que zero para a conversão.');
    }
    if (!hasBaseProvided || !isValidMeasureUnit(rawBaseUnit)) {
      errors.push('Selecione uma unidade de destino válida para a conversão.');
    } else if (code && rawBaseUnit === code) {
      errors.push('Uma unidade não pode converter para ela mesma.');
    } else if (
      code &&
      wouldCreateUnitConversionCycle(
        code,
        rawBaseUnit,
        existingCustomUnits.filter((u) => u.id !== ignoreUnitId)
      )
    ) {
      errors.push('Essa equivalência cria uma referência circular entre unidades.');
    }

    if (Number.isFinite(parsedQty) && parsedQty > 0 && hasBaseProvided && isValidMeasureUnit(rawBaseUnit)) {
      sanitizedQty = parsedQty;
      sanitizedBase = rawBaseUnit;
    }
  }

  const sanitized: {
    code: string;
    label: string;
    conversionQuantity?: number;
    conversionBaseUnit?: MeasureUnit;
  } = { code, label };
  if (sanitizedQty !== undefined && sanitizedBase !== undefined) {
    sanitized.conversionQuantity = sanitizedQty;
    sanitized.conversionBaseUnit = sanitizedBase;
  }

  return {
    valid: errors.length === 0,
    errors,
    sanitized,
  };
}

/**
 * Monta as opções de unidade para seletores de produtos e ingredientes.
 * Quando as unidades básicas já estão cadastradas no banco, utiliza exclusivamente o catálogo
 * do Firestore (refletindo edições e exclusões); caso contrário, mescla com o fallback padrão.
 */
export function mergeUnitOptions(
  builtInUnits: ReadonlyArray<UnitOption>,
  customUnits: CustomUnit[] = []
): UnitOption[] {
  if (hasWorkspaceBasicUnitsInDb(customUnits)) {
    const seen = new Set<string>();
    const sorted = [...customUnits].sort((a, b) => {
      const orderA = DEFAULT_BASIC_UNIT_ORDER.get(a.code.trim().toLowerCase());
      const orderB = DEFAULT_BASIC_UNIT_ORDER.get(b.code.trim().toLowerCase());
      if (orderA !== undefined && orderB !== undefined) return orderA - orderB;
      if (orderA !== undefined) return -1;
      if (orderB !== undefined) return 1;
      return a.label.localeCompare(b.label, 'pt-BR', { sensitivity: 'base' });
    });

    const dbOptions: UnitOption[] = [];
    for (const unit of sorted) {
      const code = unit.code.trim();
      const key = code.toLowerCase();
      if (!code || seen.has(key)) continue;
      seen.add(key);
      const labelText = unit.label.trim();
      dbOptions.push({
        value: code,
        label: labelText && labelText.toLowerCase() !== key ? `${labelText} (${code})` : code,
      });
    }
    return dbOptions;
  }

  const options: UnitOption[] = [...builtInUnits];
  const seen = new Set(options.map((o) => o.value.toLowerCase()));
  for (const unit of customUnits) {
    const code = unit.code.trim();
    const key = code.toLowerCase();
    if (!code || seen.has(key)) continue;
    seen.add(key);
    const labelText = unit.label.trim();
    options.push({
      value: code,
      label: labelText && labelText.toLowerCase() !== key ? `${labelText} (${code})` : code,
    });
  }
  return options;
}

function resolveUnitMeta(
  unit: string,
  customUnitsMap: Map<string, CustomUnitConversionSpec>,
  visited: Set<string> = new Set()
): { family: string; factorToBase: number } | null {
  if (!isValidMeasureUnit(unit)) return null;
  const normalized = unit.trim().toLowerCase();
  if (visited.has(normalized)) {
    return UNIT_CONVERSION_FAMILY[normalized] ?? { family: `custom:${normalized}`, factorToBase: 1 };
  }

  const customSpec = customUnitsMap.get(normalized);
  if (
    customSpec &&
    typeof customSpec.conversionQuantity === 'number' &&
    Number.isFinite(customSpec.conversionQuantity) &&
    customSpec.conversionQuantity > 0 &&
    typeof customSpec.conversionBaseUnit === 'string' &&
    customSpec.conversionBaseUnit.trim()
  ) {
    const baseCode = customSpec.conversionBaseUnit.trim().toLowerCase();
    if (baseCode !== normalized && isValidMeasureUnit(baseCode)) {
      const nextVisited = new Set(visited);
      nextVisited.add(normalized);
      const baseMeta = resolveUnitMeta(baseCode, customUnitsMap, nextVisited);
      if (baseMeta) {
        return {
          family: baseMeta.family,
          factorToBase: customSpec.conversionQuantity * baseMeta.factorToBase,
        };
      }
    }
  }

  return UNIT_CONVERSION_FAMILY[normalized] ?? { family: `custom:${normalized}`, factorToBase: 1 };
}

function buildCustomUnitSpecMap(
  customUnits: ReadonlyArray<CustomUnitConversionSpec> = []
): Map<string, CustomUnitConversionSpec> {
  const map = new Map<string, CustomUnitConversionSpec>();
  for (const unit of customUnits) {
    const code = unit.code.trim().toLowerCase();
    if (code) map.set(code, unit);
  }
  return map;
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

  for (const builtIn of VALID_MEASURE_UNITS) {
    pushIfCompatible(builtIn);
  }
  for (const custom of customUnits) {
    pushIfCompatible(custom.code);
  }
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
  if (!fromMeta || !toMeta) return null;
  if (fromMeta.family !== toMeta.family) return null;
  if (fromUnit.trim().toLowerCase() === toUnit.trim().toLowerCase()) return quantity;
  return (quantity * fromMeta.factorToBase) / toMeta.factorToBase;
}
