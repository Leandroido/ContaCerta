/**
 * Fachada de compatibilidade para catálogos configuráveis da empresa (unidades, categorias e formas de pagamento).
 * Reexporta os serviços modularizados por domínio já extraídos em `src/services/ledger/`.
 */
export {
  createCustomUnitRecord,
  deleteCustomUnitRecord,
  updateCustomUnitRecord,
} from '@/src/services/ledger/customUnitService';
export {
  createCategoryRecord,
  deleteCategoryRecord,
  updateCategoryRecord,
} from '@/src/services/ledger/categoryService';
export {
  createPaymentMethodRecord,
  deletePaymentMethodRecord,
  updatePaymentMethodRecord,
} from '@/src/services/ledger/paymentMethodService';
export { initializeDefaultCatalogsRecords } from '@/src/services/ledger/catalogSeedService';
