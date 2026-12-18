import { convertQuantityBetweenUnits } from '@/src/utils/ledger';
import type { CustomUnit, IngredientPriceHistoryEntry } from '@/src/types/ledger';

/**
 * Calcula a variação percentual do custo unitário entre o registro atual
 * e o registro anterior no histórico de preços do ingrediente.
 * Retorna `null` quando não há registro anterior ou a conversão de unidade é inválida.
 */
export function computeIngredientPriceDeltaPct(
  current: IngredientPriceHistoryEntry,
  previous: IngredientPriceHistoryEntry | undefined,
  customUnits: CustomUnit[]
): number | null {
  if (!previous || current.packageQuantity <= 0 || previous.packageQuantity <= 0) {
    return null;
  }

  const prevQtyInEntryUnit = convertQuantityBetweenUnits(
    previous.packageQuantity,
    previous.unit,
    current.unit,
    customUnits
  );
  if (prevQtyInEntryUnit === null || prevQtyInEntryUnit <= 0) {
    return null;
  }

  const currentPerUnit = current.packagePriceCents / current.packageQuantity;
  const previousPerUnit = previous.packagePriceCents / prevQtyInEntryUnit;
  if (previousPerUnit <= 0) {
    return null;
  }

  return ((currentPerUnit - previousPerUnit) / previousPerUnit) * 100;
}
