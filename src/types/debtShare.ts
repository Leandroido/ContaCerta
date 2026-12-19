import type {
  CustomerBalanceSummary,
  Payment,
  Sale,
  SaleItem,
  WorkspacePaymentMethod,
} from '@/src/types/ledger';

/** Estado do modal de pré-visualização para envio manual de cobrança por imagem/WhatsApp. */
export interface SharePreviewState {
  previewUrl: string;
  pngBlob: Blob;
  waUrl: string;
  summaryText: string;
  customerName: string;
}

/** Feedback visual exibido após ações de compartilhamento ou cópia. */
export interface DebtShareFeedback {
  type: 'success' | 'error';
  text: string;
}

/** Opções de entrada do hook `useDebtReportShare`. */
export interface UseDebtReportShareOptions {
  workspaceName: string;
  workspaceLogo: string | null;
  workspacePixKey?: string;
  balances: CustomerBalanceSummary[];
  sales: Sale[];
  saleItems: SaleItem[];
  payments: Payment[];
  paymentMethods?: WorkspacePaymentMethod[];
  selectedCustomerId: string;
  onRecordContact?: (customerId: string, contactDate: string, note: string) => Promise<void>;
}

/** Opções de entrada do hook `useCustomerDebtShare` para atalhos rápidos de cobrança por cliente. */
export interface UseCustomerDebtShareOptions {
  workspaceName: string;
  workspaceLogo: string | null;
  workspacePixKey?: string;
  balances: CustomerBalanceSummary[];
  sales: Sale[];
  saleItems: SaleItem[];
  payments: Payment[];
  paymentMethods?: WorkspacePaymentMethod[];
  onRecordContact?: (customerId: string, contactDate: string, note: string) => Promise<void>;
}
