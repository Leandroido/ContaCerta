/**
 * Fachada de persistência para produtos simples e produtos com ficha técnica (receita) no Firestore.
 */
export { createProductRecord } from '@/src/services/ledger/products/productCreateService';
export { updateProductRecord } from '@/src/services/ledger/products/productUpdateService';
export { saveProductWithRecipeRecord } from '@/src/services/ledger/products/productWithRecipeService';
export {
  deleteProductRecord,
  toggleProductActiveRecord,
  toggleProductShowInSalesRecord,
} from '@/src/services/ledger/products/productStatusDeleteService';
