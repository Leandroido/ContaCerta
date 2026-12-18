/**
 * Contratos de filtros e props compartilhados na página de Clientes e seus subcomponentes.
 */
import type { Customer, CustomerBalanceSummary, CustomerInput } from '@/src/types/ledger';

export type CustomerFilterTab = 'all' | 'owing' | 'overdue' | 'settled';

export interface CustomersPageProps {
  loading: boolean;
  canEdit: boolean;
  workspaceName?: string;
  workspacePixKey?: string;
  balances: CustomerBalanceSummary[];
  onCreateCustomer: (input: CustomerInput) => Promise<string>;
  onUpdateCustomer: (customerId: string, input: CustomerInput) => Promise<void>;
  onDeleteCustomer: (customerId: string) => Promise<void>;
  onNewSale?: (customerId: string) => void;
  onOpenReport: (customerId: string) => void;
  onRecordPayment: (customerId: string) => void;
  onShareWhatsApp?: (customerId: string) => void;
  sharingCustomerId?: string | null;
  hasTruncatedHistory?: boolean;
  loadingOlderHistory?: boolean;
  onLoadOlderHistory?: () => Promise<void>;
}

export interface CustomersListSectionProps {
  filteredBalances: CustomerBalanceSummary[];
  canEdit: boolean;
  workspaceName: string;
  workspacePixKey: string;
  confirmDeleteId: string | null;
  setConfirmDeleteId: (customerId: string | null) => void;
  sharingCustomerId?: string | null;
  onSafeDelete: (customerId: string) => Promise<void>;
  onEditCustomer: (customer: Customer) => void;
  onNewSale?: (customerId: string) => void;
  onRecordPayment: (customerId: string) => void;
  onOpenReport: (customerId: string) => void;
  onShareWhatsApp?: (customerId: string) => void;
}
