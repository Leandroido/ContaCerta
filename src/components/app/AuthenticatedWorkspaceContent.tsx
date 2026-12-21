import { useMemo } from 'react';
import type { User } from 'firebase/auth';
import { AppShell } from '@/src/components/AppShell';
import { EmptyWorkspaceNotice } from '@/src/components/app/PageSkeleton';
import { WorkspaceCoreSections } from '@/src/components/app/WorkspaceCoreSections';
import { WorkspaceGlobalModals } from '@/src/components/app/WorkspaceGlobalModals';
import { WorkspaceOperationsSections } from '@/src/components/app/WorkspaceOperationsSections';
import { WorkspaceSettingsSection } from '@/src/components/app/WorkspaceSettingsSection';
import type { useAppWorkspaceNavigation } from '@/src/hooks/useAppWorkspaceNavigation';
import type { useCustomerDebtShare } from '@/src/hooks/useCustomerDebtShare';
import type { useLedgerData } from '@/src/hooks/useLedgerData';
import type { useWorkspace } from '@/src/hooks/useWorkspace';

interface AuthenticatedWorkspaceContentProps {
  user: User;
  workspace: ReturnType<typeof useWorkspace>;
  ledger: ReturnType<typeof useLedgerData>;
  debtShare: ReturnType<typeof useCustomerDebtShare>;
  nav: ReturnType<typeof useAppWorkspaceNavigation>;
  hasGmailAccess: boolean;
  onAuthorizeGmailSend: () => Promise<string>;
  onClearGmailAccess: () => void;
  onSignOut: () => Promise<void>;
}

/** Composição do shell autenticado com seções ativas e modais globais do workspace. */
export function AuthenticatedWorkspaceContent(props: AuthenticatedWorkspaceContentProps) {
  const { user, workspace, ledger, debtShare, nav, hasGmailAccess, onAuthorizeGmailSend, onClearGmailAccess, onSignOut } = props;

  const editingSale = useMemo(
    () =>
      nav.saleModalState.saleId
        ? ledger.sales.find((sale) => sale.id === nav.saleModalState.saleId) ?? null
        : null,
    [nav.saleModalState.saleId, ledger.sales]
  );
  const editingSaleItems = useMemo(
    () => (editingSale ? ledger.saleItems.filter((item) => item.saleId === editingSale.id) : []),
    [editingSale, ledger.saleItems]
  );
  const hasAnyData =
    ledger.products.length > 0 || ledger.customers.length > 0 || ledger.sales.length > 0 || ledger.payments.length > 0;
  const hasActiveWorkspace = Boolean(workspace.activeWorkspaceId);
  const canEditActiveWorkspace = Boolean(hasActiveWorkspace && ledger.canEdit);

  return (
    <AppShell
      activeSection={nav.activeSection}
      onNavigate={nav.navigateToSection}
      onNewSale={() => nav.setSaleModalState({ open: true })}
      user={user}
      isMaster={workspace.isMaster}
      canEdit={canEditActiveWorkspace}
      activeWorkspaceId={workspace.activeWorkspaceId}
      activeWorkspaceName={workspace.activeWorkspace?.name ?? 'ContaCerta'}
      activeRole={workspace.activeRole}
      memberships={workspace.memberships}
      pendingInvitesCount={workspace.pendingInvites.length}
      onSelectWorkspace={workspace.selectWorkspace}
      onSignOut={onSignOut}
    >
      {!hasActiveWorkspace && nav.activeSection !== 'team' && nav.activeSection !== 'settings' ? (
        <EmptyWorkspaceNotice onGoToSettings={() => nav.navigateToSection('settings')} />
      ) : (
        <>
          <WorkspaceCoreSections
            workspace={workspace}
            ledger={ledger}
            debtShare={debtShare}
            nav={nav}
            canEdit={canEditActiveWorkspace}
            hasAnyData={hasAnyData}
          />
          <WorkspaceOperationsSections
            workspace={workspace}
            ledger={ledger}
            nav={nav}
            canEdit={canEditActiveWorkspace}
            userUid={user.uid}
            userEmail={user.email ?? ''}
            hasGmailAccess={hasGmailAccess}
            onAuthorizeGmailSend={onAuthorizeGmailSend}
            onClearGmailAccess={onClearGmailAccess}
          />
        </>
      )}

      <WorkspaceSettingsSection
        visible={nav.activeSection === 'settings'}
        userEmail={user.email ?? ''}
        workspace={workspace}
        ledger={ledger}
      />

      <WorkspaceGlobalModals
        canEdit={canEditActiveWorkspace}
        ledger={ledger}
        debtShare={debtShare}
        nav={nav}
        editingSale={editingSale}
        editingSaleItems={editingSaleItems}
      />
    </AppShell>
  );
}
