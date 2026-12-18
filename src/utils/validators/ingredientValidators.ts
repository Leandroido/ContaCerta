/**
 * Validador de cadastro e atualização de ingredientes (insumos).
 */
import type { IngredientInput } from '@/src/types/ledger';
import { BLUEPRINT_LIMITS } from '@/src/utils/constants';
import { getTodayISODate } from '@/src/utils/formatters';
import { isValidMeasureUnit } from '@/src/utils/unitConversion';

/** Valida e sanitiza os campos de um ingrediente e sua data de cotação. */
export function validateIngredientInput(input: IngredientInput): {
  valid: boolean;
  errors: string[];
  sanitized: IngredientInput & { recordedDate: string };
} {
  const errors: string[] = [];
  const name = input.name.trim().slice(0, BLUEPRINT_LIMITS.INGREDIENT_NAME_MAX);
  const notes = input.notes.trim().slice(0, BLUEPRINT_LIMITS.INGREDIENT_NOTES_MAX);
  const packagePriceCents = Math.round(input.packagePriceCents);
  const packageQuantity = Math.round(input.packageQuantity * 10000) / 10000;
  const recordedDate =
    input.recordedDate && BLUEPRINT_LIMITS.ISO_DATE_PATTERN.test(input.recordedDate)
      ? input.recordedDate
      : getTodayISODate();

  if (!name) {
    errors.push('Informe o nome do ingrediente.');
  }
  if (!isValidMeasureUnit(input.unit)) {
    errors.push('Selecione uma unidade de medida válida.');
  }
  if (
    !Number.isFinite(packageQuantity) ||
    packageQuantity <= 0 ||
    packageQuantity > BLUEPRINT_LIMITS.INGREDIENT_QTY_MAX
  ) {
    errors.push('Informe uma quantidade de embalagem/referência maior que zero.');
  }
  if (
    !Number.isInteger(packagePriceCents) ||
    packagePriceCents < 0 ||
    packagePriceCents > BLUEPRINT_LIMITS.UNIT_PRICE_CENTS_MAX
  ) {
    errors.push('Informe um valor válido para o ingrediente.');
  }
  if (input.recordedDate && !BLUEPRINT_LIMITS.ISO_DATE_PATTERN.test(input.recordedDate)) {
    errors.push('Data do registro de preço inválida.');
  }

  return {
    valid: errors.length === 0,
    errors,
    sanitized: {
      name,
      unit: input.unit,
      packageQuantity,
      packagePriceCents,
      notes,
      recordedDate,
    },
  };
}
