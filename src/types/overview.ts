/**
 * Contratos de props e filtros da página de Visão Geral.
 */
import type { AppSection } from '@/src/components/AppShell';
import type { CustomerBalanceSummary, CustomerInput, WorkspaceInvite } from '@/src/types/ledger';

export type OverviewQuickFilter = 'open' | 'overdue';

export interface OverviewPageProps {
  loading: boolean;
  canEdit: boolean;
  workspaceName?: string;
  workspacePixKey?: string;
  balances: CustomerBalanceSummary[];
  pendingInvites: WorkspaceInvite[];
  hasAnyData: boolean;
  hasTruncatedHistory?: boolean;
  loadingOlderHistory?: boolean;
  onLoadOlderHistory?: () => Promise<void>;
  onNavigate: (section: AppSection) => void;
  onOpenReport: (customerId: string) => void;
  onNewSale: (customerId?: string) => void;
  onRecordPayment: (customerId?: string) => void;
  onShareWhatsApp?: (customerId: string) => void;
  sharingCustomerId?: string | null;
  onCreateCustomer: (input: CustomerInput) => Promise<string>;
  onAcceptInvite: (invite: WorkspaceInvite) => Promise<void>;
  onSeedSampleData: () => Promise<void>;
}

export interface OverviewCustomerListProps {
  displayedCustomers: CustomerBalanceSummary[];
  canEdit: boolean;
  workspaceName: string;
  workspacePixKey: string;
  sharingCustomerId?: string | null;
  onNewSale: (customerId?: string) => void;
  onRecordPayment: (customerId?: string) => void;
  onOpenReport: (customerId: string) => void;
  onShareWhatsApp?: (customerId: string) => void;
}
