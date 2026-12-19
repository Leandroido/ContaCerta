/**
 * Fachada do serviço de persistência de vendas no Firestore.
 */
export { createCreditSaleRecord } from '@/src/services/ledger/sales/createSaleRecord';
export { updateCreditSaleRecord } from '@/src/services/ledger/sales/updateSaleRecord';
export {
  cancelSaleRecord,
  deleteSaleWithItemsRecord,
} from '@/src/services/ledger/sales/cancelDeleteSaleRecord';
