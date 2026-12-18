/**
 * Fachada de utilitários de saldos FIFO, filtros de clientes e exportação de extratos.
 */
export { computeCustomerBalances } from '@/src/utils/balances/customerBalances';
export {
  filterCustomerBalancesByName,
  filterCustomerBalancesByQuery,
} from '@/src/utils/balances/customerBalanceFilters';
export {
  buildCustomerStatement,
  getReceivableSales,
} from '@/src/utils/balances/customerStatement';
export {
  buildStatementCsv,
  buildWhatsAppDebtSummary,
} from '@/src/utils/balances/statementExportFormatters';
