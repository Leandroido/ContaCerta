/**
 * Serviço de persistência para insumos, lote de entrada, histórico de preços e compras em lote.
 * Reexporta os submódulos de `src/services/ledger/ingredients/*`.
 */
export {
  createIngredientRecord,
  createIngredientsBatchRecords,
} from '@/src/services/ledger/ingredients/ingredientCreateService';
export { updateIngredientRecord } from '@/src/services/ledger/ingredients/ingredientUpdateService';
export { deleteIngredientRecord } from '@/src/services/ledger/ingredients/ingredientDeleteService';
export { registerIngredientsPurchaseRecord } from '@/src/services/ledger/ingredients/ingredientPurchaseService';
