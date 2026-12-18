/**
 * Utilitário puro de validação do formulário de equivalência de unidade personalizada.
 */
import type { CustomUnitInput } from '@/src/types/ledger';
import { normalizeCustomUnitCode, parsePositiveQuantity } from '@/src/utils/ledger';

/** Valida e monta o payload de unidade personalizada a partir dos campos de texto do formulário. */
export function buildValidatedConversionInput(
  code: string,
  label: string,
  qtyRaw: string,
  baseRaw: string
): CustomUnitInput {
  const qtyTrimmed = qtyRaw.trim();
  const baseTrimmed = normalizeCustomUnitCode(baseRaw);
  const hasQty = qtyTrimmed.length > 0;
  const hasBase = baseTrimmed.length > 0;

  if (!hasQty && !hasBase) {
    return { code, label };
  }

  const parsedQty = parsePositiveQuantity(qtyTrimmed);
  if (!parsedQty) {
    throw new Error('Informe uma quantidade equivalente maior que zero (ex.: 12 ou 0,5).');
  }
  if (!hasBase) {
    throw new Error('Selecione a unidade de destino para a equivalência.');
  }

  return {
    code,
    label,
    conversionQuantity: parsedQty,
    conversionBaseUnit: baseTrimmed,
  };
}
