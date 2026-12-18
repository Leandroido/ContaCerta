/**
 * Componente raiz autenticado do ContaCerta.
 * Orquestra sessão, vínculo de workspace, pré-carregamento em segundo plano e guardas de acesso.
 */
import { Suspense } from 'react';
import { ErrorBoundary } from '@/src/components/ErrorBoundary';
import { AuthenticatedWorkspaceContent } from '@/src/components/app/AuthenticatedWorkspaceContent';
import { PageSkeleton } from '@/src/components/app/PageSkeleton';
import { InviteGatePage } from '@/src/components/app/WorkspaceLazyRegistry';
import { FirebaseProvider, useAuth } from '@/src/context/AuthContext';
import { useAppWorkspaceNavigation } from '@/src/hooks/useAppWorkspaceNavigation';
import { useBackgroundScreenPreload } from '@/src/hooks/useBackgroundScreenPreload';
import { useCustomerDebtShare } from '@/src/hooks/useCustomerDebtShare';
import { useLedgerData } from '@/src/hooks/useLedgerData';
import { useWorkspace } from '@/src/hooks/useWorkspace';
import { LoginPage } from '@/src/pages/LoginPage';
import { BACKGROUND_SCREEN_LOADERS } from '@/src/utils/lazyScreens';

function AuthenticatedWorkspace() {
  const { authReady, user, hasGmailAccess, authorizeGmailSend, clearGmailAccess, signOutUser } = useAuth();
  const workspace = useWorkspace();

  const nav = useAppWorkspaceNavigation({
    hasUser: Boolean(user),
    workspaceReady: workspace.ready,
    activeWorkspaceId: workspace.activeWorkspaceId,
    isMaster: workspace.isMaster,
    membershipsCount: workspace.memberships.length,
    pendingInvitesCount: workspace.pendingInvites.length,
  });

  const ledger = useLedgerData(workspace.activeWorkspaceId, workspace.activeRole, {
    includeProductionCatalogs: nav.productionCatalogsEnabled,
  });

  useBackgroundScreenPreload({
    enabled: Boolean(
      authReady && user && workspace.ready && (workspace.isMaster || workspace.memberships.length > 0) && !ledger.overviewLoading
    ),
    contextKey: workspace.activeWorkspaceId,
    loaders: BACKGROUND_SCREEN_LOADERS,
    onBackgroundReady: nav.enableProductionCatalogs,
  });

  const debtShare = useCustomerDebtShare({
    workspaceName: workspace.activeWorkspace?.name ?? 'ContaCerta',
    workspaceLogo: workspace.workspaceLogo,
    workspacePixKey: workspace.activeWorkspace?.pixKey ?? '',
    balances: ledger.customerBalances,
    sales: ledger.sales,
    saleItems: ledger.saleItems,
    payments: ledger.payments,
    paymentMethods: ledger.paymentMethods,
    onRecordContact: ledger.recordCustomerContact,
  });

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-sm text-slate-500">Carregando sessão...</div>
      </div>
    );
  }
  if (!user) return <LoginPage />;
  if (!workspace.ready) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-sm text-slate-500">Verificando acesso...</div>
      </div>
    );
  }
  if (!workspace.isMaster && workspace.memberships.length === 0) {
    return (
      <Suspense fallback={<PageSkeleton />}>
        <InviteGatePage
          userEmail={user.email ?? ''}
          pendingInvites={workspace.pendingInvites}
          onAcceptInvite={workspace.acceptInvite}
          onDeclineInvite={workspace.declineInvite}
          onSignOut={signOutUser}
        />
      </Suspense>
    );
  }

  return (
    <AuthenticatedWorkspaceContent
      user={user}
      workspace={workspace}
      ledger={ledger}
      debtShare={debtShare}
      nav={nav}
      hasGmailAccess={hasGmailAccess}
      onAuthorizeGmailSend={authorizeGmailSend}
      onClearGmailAccess={clearGmailAccess}
      onSignOut={signOutUser}
    />
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <FirebaseProvider>
        <AuthenticatedWorkspace />
      </FirebaseProvider>
    </ErrorBoundary>
  );
}
