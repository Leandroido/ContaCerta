import { Suspense } from 'react';
import { PageSkeleton } from '@/src/components/app/PageSkeleton';
import { DebtReportPage, SalesPage, TeamAccessPage } from '@/src/components/app/WorkspaceLazyRegistry';
import type { useLedgerData } from '@/src/hooks/useLedgerData';
import type { useWorkspace } from '@/src/hooks/useWorkspace';
import type { useAppWorkspaceNavigation } from '@/src/hooks/useAppWorkspaceNavigation';

interface WorkspaceOperationsSectionsProps {
  workspace: ReturnType<typeof useWorkspace>;
  ledger: ReturnType<typeof useLedgerData>;
  nav: ReturnType<typeof useAppWorkspaceNavigation>;
  canEdit: boolean;
  userUid: string;
  userEmail: string;
  hasGmailAccess: boolean;
  onAuthorizeGmailSend: () => Promise<string>;
  onClearGmailAccess: () => void;
}

/** Renderiza as seções operacionais e administrativas: Vendas, Extrato de Dívida e Equipe. */
export function WorkspaceOperationsSections(props: WorkspaceOperationsSectionsProps) {
  const {
    workspace,
    ledger,
    nav,
    canEdit,
    userUid,
    userEmail,
    hasGmailAccess,
    onAuthorizeGmailSend,
    onClearGmailAccess,
  } = props;

  return (
    <>
      {nav.activeSection === 'sales' && (
        <Suspense fallback={<PageSkeleton />}>
          <SalesPage
            loading={ledger.loading}
            canEdit={canEdit}
            balances={ledger.customerBalances}
            products={ledger.products}
            sales={ledger.sales}
            saleItems={ledger.saleItems}
            payments={ledger.payments}
            paymentMethods={ledger.paymentMethods}
            onNewSale={(customerId) => nav.setSaleModalState({ open: true, customerId })}
            onEditSale={(saleId) => nav.setSaleModalState({ open: true, saleId })}
            onRecordPayment={(customerId) => nav.setPaymentModalState({ open: true, customerId })}
            onOpenReport={nav.openReportForCustomer}
            onCancelSale={ledger.cancelSale}
            onDeleteSale={ledger.deleteSaleWithItems}
            onDeletePayment={ledger.deletePayment}
            hasTruncatedHistory={ledger.hasTruncatedHistory}
            loadingOlderHistory={ledger.loadingOlderHistory}
            onLoadOlderHistory={ledger.loadOlderHistory}
          />
        </Suspense>
      )}

      {nav.activeSection === 'report' && (
        <Suspense fallback={<PageSkeleton />}>
          <DebtReportPage
            loading={ledger.loading}
            canEdit={canEdit}
            workspaceName={workspace.activeWorkspace?.name ?? 'Minha Empresa'}
            workspaceLogo={workspace.workspaceLogo}
            workspacePixKey={workspace.activeWorkspace?.pixKey ?? ''}
            balances={ledger.customerBalances}
            sales={ledger.sales}
            saleItems={ledger.saleItems}
            payments={ledger.payments}
            paymentMethods={ledger.paymentMethods}
            selectedCustomerId={nav.reportCustomerId}
            onSelectCustomer={nav.setReportCustomerId}
            onRecordPayment={(customerId) => nav.setPaymentModalState({ open: true, customerId })}
            onEditSale={(saleId) => nav.setSaleModalState({ open: true, saleId })}
            hasTruncatedHistory={ledger.hasTruncatedHistory}
            loadingOlderHistory={ledger.loadingOlderHistory}
            onLoadOlderHistory={ledger.loadOlderHistory}
            onRecordContact={ledger.recordCustomerContact}
          />
        </Suspense>
      )}

      {nav.activeSection === 'team' && (
        <Suspense fallback={<PageSkeleton />}>
          <TeamAccessPage
            currentUid={userUid}
            currentUserEmail={userEmail}
            isMaster={workspace.isMaster}
            isBaseMaster={workspace.isBaseMaster}
            platformAdmins={workspace.platformAdmins}
            onCreatePlatformAdmin={workspace.createPlatformAdmin}
            onUpdatePlatformAdmin={workspace.updatePlatformAdmin}
            onDeletePlatformAdmin={workspace.deletePlatformAdmin}
            hasGmailAccess={hasGmailAccess}
            activeWorkspace={workspace.activeWorkspace}
            activeRole={workspace.activeRole}
            members={workspace.members}
            pendingInvites={workspace.pendingInvites}
            sentInvites={workspace.sentInvites}
            onInviteMember={workspace.inviteMember}
            onAcceptInvite={workspace.acceptInvite}
            onDeclineInvite={workspace.declineInvite}
            onCancelInvite={workspace.cancelInvite}
            onUpdateMemberRole={workspace.updateMemberRole}
            onRemoveMember={workspace.removeMember}
            onAuthorizeGmailSend={onAuthorizeGmailSend}
            onClearGmailAccess={onClearGmailAccess}
            onNavigateToSettings={() => nav.navigateToSection('settings')}
          />
        </Suspense>
      )}
    </>
  );
}
