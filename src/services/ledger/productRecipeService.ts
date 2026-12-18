/**
 * Fachada de compatibilidade para persistência de produtos, receitas, kits, ingredientes e cascata de custos.
 * Reexporta os serviços modularizados por domínio já extraídos em `src/services/ledger/`.
 */
export {
  collectAffectedKitUpdates,
  syncWorkspaceKitCosts,
} from '@/src/services/ledger/kitCostCascade';
export {
  createProductRecord,
  deleteProductRecord,
  saveProductWithRecipeRecord,
  toggleProductActiveRecord,
  toggleProductShowInSalesRecord,
  updateProductRecord,
} from '@/src/services/ledger/productService';
export { saveProductWithKitRecord } from '@/src/services/ledger/productKitService';
export {
  createIngredientRecord,
  createIngredientsBatchRecords,
  deleteIngredientRecord,
  registerIngredientsPurchaseRecord,
  updateIngredientRecord,
} from '@/src/services/ledger/ingredientService';
