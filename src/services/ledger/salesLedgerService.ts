/**
 * Fachada de compatibilidade para persistência de clientes, vendas, pagamentos, seed inicial e restauração de backup.
 * Reexporta os serviços modularizados por domínio já extraídos em `src/services/ledger/`.
 */
export {
  clearCustomerContactRecord,
  createCustomerRecord,
  deleteCustomerRecord,
  recordCustomerContactRecord,
  updateCustomerRecord,
} from '@/src/services/ledger/customerService';
export {
  cancelSaleRecord,
  createCreditSaleRecord,
  deleteSaleWithItemsRecord,
  updateCreditSaleRecord,
} from '@/src/services/ledger/salesService';
export {
  createPaymentRecord,
  deletePaymentRecord,
} from '@/src/services/ledger/paymentService';
export { seedSampleDataRecords } from '@/src/services/ledger/sampleSeedService';
export { importWorkspaceBackupRecords } from '@/src/services/ledger/backupRestoreService';
