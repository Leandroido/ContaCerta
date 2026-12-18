import { BLUEPRINT_LIMITS } from '@/src/utils/constants';
import {
  isValidMeasureUnit,
  normalizeCustomUnitCode,
  type CustomUnitConversionSpec,
} from '@/src/utils/units/unitBasics';
import type { CustomUnit, CustomUnitInput, MeasureUnit } from '@/src/types/ledger';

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
    if (visited.has(cursor)) return true;
    visited.add(cursor);
    const unitSpec = byCode.get(cursor);
    const nextBase = unitSpec?.conversionBaseUnit ? normalizeCustomUnitCode(unitSpec.conversionBaseUnit) : '';
    if (!nextBase || !(unitSpec?.conversionQuantity && unitSpec.conversionQuantity > 0)) break;
    cursor = nextBase;
  }

  return false;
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
  sanitized: { code: string; label: string; conversionQuantity?: number; conversionBaseUnit?: MeasureUnit };
} {
  const errors: string[] = [];
  const code = normalizeCustomUnitCode(input.code ?? '');
  const label = (input.label ?? '').trim().slice(0, 40) || code;

  if (!code || !/^\S+$/.test(code)) {
    errors.push('Informe a sigla da unidade (sem espaços, ex.: un, kg, dz, bdj).');
  } else if (code.length > BLUEPRINT_LIMITS.PRODUCT_UNIT_MAX) {
    errors.push(`A sigla deve ter no máximo ${BLUEPRINT_LIMITS.PRODUCT_UNIT_MAX} caracteres.`);
  }
  if (code && existingCustomUnits.some((u) => u.id !== ignoreUnitId && u.code.trim().toLowerCase() === code)) {
    errors.push(`A unidade "${code}" já está cadastrada no banco.`);
  }

  const rawBaseUnit = typeof input.conversionBaseUnit === 'string' ? normalizeCustomUnitCode(input.conversionBaseUnit) : '';
  const hasQtyProvided = input.conversionQuantity !== undefined;
  const hasBaseProvided = rawBaseUnit.length > 0;
  const sanitized: { code: string; label: string; conversionQuantity?: number; conversionBaseUnit?: MeasureUnit } = { code, label };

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
      wouldCreateUnitConversionCycle(code, rawBaseUnit, existingCustomUnits.filter((u) => u.id !== ignoreUnitId))
    ) {
      errors.push('Essa equivalência cria uma referência circular entre unidades.');
    }

    if (Number.isFinite(parsedQty) && parsedQty > 0 && hasBaseProvided && isValidMeasureUnit(rawBaseUnit)) {
      sanitized.conversionQuantity = parsedQty;
      sanitized.conversionBaseUnit = rawBaseUnit;
    }
  }

  return { valid: errors.length === 0, errors, sanitized };
}
