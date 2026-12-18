/**
 * Mutações de clientes, vendas a prazo, pagamentos, backup e dados de exemplo.
 */
import {
  cancelSaleRecord,
  clearCustomerContactRecord,
  createCreditSaleRecord,
  createCustomerRecord,
  createPaymentRecord,
  deleteCustomerRecord,
  deletePaymentRecord,
  deleteSaleWithItemsRecord,
  importWorkspaceBackupRecords,
  recordCustomerContactRecord,
  seedSampleDataRecords,
  updateCreditSaleRecord,
  updateCustomerRecord,
  type LedgerSessionCtx,
} from '@/src/services/ledgerService';
import type { CustomerInput, PaymentInput, SaleInput } from '@/src/types/ledger';
import type { ParsedWorkspaceBackup } from '@/src/utils/databaseRestore';

/**
 * Expõe operações de escrita financeiras e utilitários administrativos do workspace.
 */
export function useLedgerSalesAndWorkspaceMutations(getSessionCtx: () => LedgerSessionCtx) {
  return {
    createCustomer: (input: CustomerInput) => createCustomerRecord(getSessionCtx(), input),
    updateCustomer: (customerId: string, input: CustomerInput) =>
      updateCustomerRecord(getSessionCtx(), customerId, input),
    deleteCustomer: (customerId: string) => deleteCustomerRecord(getSessionCtx(), customerId),
    recordCustomerContact: (customerId: string, contactDate?: string, note?: string) =>
      recordCustomerContactRecord(getSessionCtx(), customerId, contactDate, note),
    clearCustomerContact: (customerId: string) =>
      clearCustomerContactRecord(getSessionCtx(), customerId),
    createCreditSale: (input: SaleInput) => createCreditSaleRecord(getSessionCtx(), input),
    updateCreditSale: (saleId: string, input: SaleInput) =>
      updateCreditSaleRecord(getSessionCtx(), saleId, input),
    cancelSale: (saleId: string) => cancelSaleRecord(getSessionCtx().workspaceId, saleId),
    deleteSaleWithItems: (saleId: string) => deleteSaleWithItemsRecord(getSessionCtx(), saleId),
    createPayment: (input: PaymentInput) => createPaymentRecord(getSessionCtx(), input),
    deletePayment: (paymentId: string) => deletePaymentRecord(getSessionCtx(), paymentId),
    importWorkspaceBackup: (
      backup: ParsedWorkspaceBackup,
      mode: 'skip_existing' | 'update_existing' = 'skip_existing'
    ) => importWorkspaceBackupRecords(getSessionCtx(), backup, mode),
    seedSampleData: () => seedSampleDataRecords(getSessionCtx()),
  };
}
