/**
 * Mutações de catálogos auxiliares (categorias, unidades de medida e formas de pagamento).
 */
import {
  createCategoryRecord, createCustomUnitRecord, createPaymentMethodRecord,
  deleteCategoryRecord, deleteCustomUnitRecord, deletePaymentMethodRecord,
  initializeDefaultCatalogsRecords, updateCategoryRecord, updateCustomUnitRecord,
  updatePaymentMethodRecord, type LedgerSessionCtx,
} from '@/src/services/ledgerService';
import type {
  CustomUnitInput, ProductCategoryInput, WorkspacePaymentMethodInput,
} from '@/src/types/ledger';

/** Expõe operações CRUD para categorias, unidades personalizadas e métodos de pagamento. */
export function useLedgerWorkspaceCatalogMutations(getSessionCtx: () => LedgerSessionCtx) {
  return {
    createCategory: (input: ProductCategoryInput) => createCategoryRecord(getSessionCtx(), input),
    updateCategory: (id: string, input: ProductCategoryInput) => updateCategoryRecord(getSessionCtx(), id, input),
    deleteCategory: (id: string) => deleteCategoryRecord(getSessionCtx(), id),
    createCustomUnit: (input: CustomUnitInput) => createCustomUnitRecord(getSessionCtx(), input),
    updateCustomUnit: (id: string, input: CustomUnitInput) => updateCustomUnitRecord(getSessionCtx(), id, input),
    deleteCustomUnit: (id: string) => deleteCustomUnitRecord(getSessionCtx(), id),
    createPaymentMethod: (input: WorkspacePaymentMethodInput) => createPaymentMethodRecord(getSessionCtx(), input),
    updatePaymentMethod: (id: string, input: WorkspacePaymentMethodInput) =>
      updatePaymentMethodRecord(getSessionCtx(), id, input),
    deletePaymentMethod: (id: string) => deletePaymentMethodRecord(getSessionCtx(), id),
    initializeDefaultCatalogs: () => initializeDefaultCatalogsRecords(getSessionCtx()),
  };
}
