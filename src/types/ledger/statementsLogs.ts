/**
 * Contratos de saldos consolidados, extratos de cliente e logs técnicos de erro.
 */
import type { Customer, Sale, SaleItem } from './customersSales';
import type { Payment } from './payments';

/** Classificação consolidada da situação financeira de um cliente. */
export type CustomerDebtStatus = 'quitado' | 'em_dia' | 'em_atraso' | 'credito';

/** Resumo financeiro calculado em tempo real para um cliente. */
export interface CustomerBalanceSummary {
  customer: Customer;
  totalPurchasedCents: number;
  totalPaidCents: number;
  balanceDueCents: number;
  overdueCents: number;
  openSalesCount: number;
  itemsCount: number;
  lastSaleDate: string | null;
  lastPaymentDate: string | null;
  nextDueDate: string | null;
  status: CustomerDebtStatus;
  creditLimitExceeded: boolean;
}

/** Lançamento cronológico (débito ou crédito) exibido no extrato do cliente. */
export interface StatementLedgerEntry {
  id: string;
  date: string;
  kind: 'sale' | 'payment';
  referenceId: string;
  description: string;
  details: string;
  dueDate?: string;
  debitCents: number;
  creditCents: number;
  runningBalanceCents: number;
}

/** Extrato completo consolidado para visualização, impressão ou envio ao cliente. */
export interface CustomerStatement {
  summary: CustomerBalanceSummary;
  sales: Array<Sale & { items: SaleItem[]; isOverdue: boolean; unpaidPortionCents: number }>;
  saleItems: SaleItem[];
  payments: Payment[];
  ledgerEntries: StatementLedgerEntry[];
  generatedAtIso: string;
}

/** Origem de um evento registrado no log de diagnóstico do sistema. */
export type AppErrorSource = 'firestore' | 'runtime' | 'promise' | 'boundary' | 'action';

/** Entrada de erro armazenada localmente e sincronizada na nuvem para auditoria técnica. */
export interface AppErrorLogEntry {
  id: string;
  workspaceId: string | null;
  ownerId: string;
  userEmail: string;
  source: AppErrorSource;
  operation: string;
  path: string;
  message: string;
  details: string;
  buildId: string;
  createdAtMs: number;
  origin: 'local' | 'cloud';
}
