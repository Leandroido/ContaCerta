/**
 * Componente raiz autenticado do ContaCerta.
 * Coordena o controle de acesso por empresa, aceitação de convites pendentes,
 * navegação entre módulos (Visão Geral, Produtos, Clientes, Vendas, Relatórios e Equipe)
 * e abertura global dos modais de venda e pagamento.
 */
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Building2, X } from 'lucide-react';
import { AppShell, type AppSection } from '@/src/components/AppShell';
import { DebtShareModal } from '@/src/components/DebtShareModal';
import { ErrorBoundary } from '@/src/components/ErrorBoundary';
import { FirebaseProvider, useAuth } from '@/src/context/AuthContext';
import { useBackgroundScreenPreload } from '@/src/hooks/useBackgroundScreenPreload';
import { useCustomerDebtShare } from '@/src/hooks/useCustomerDebtShare';
import { useLedgerData } from '@/src/hooks/useLedgerData';
import { usePersistOnHide } from '@/src/hooks/usePersistOnHide';
import { useWorkspace } from '@/src/hooks/useWorkspace';
import { LoginPage } from '@/src/pages/LoginPage';
import { OverviewPage } from '@/src/pages/OverviewPage';

// Loaders das telas e modais secundários para carregamento sob demanda e pré-carregamento em segundo plano
const loadProductsPage = () => import('@/src/pages/ProductsPage').then((m) => ({ default: m.ProductsPage }));
const loadCustomersPage = () => import('@/src/pages/CustomersPage').then((m) => ({ default: m.CustomersPage }));
const loadSalesPage = () => import('@/src/pages/SalesPage').then((m) => ({ default: m.SalesPage }));
const loadDebtReportPage = () => import('@/src/pages/DebtReportPage').then((m) => ({ default: m.DebtReportPage }));
const loadTeamAccessPage = () => import('@/src/pages/TeamAccessPage').then((m) => ({ default: m.TeamAccessPage }));
const loadSettingsPage = () => import('@/src/pages/SettingsPage').then((m) => ({ default: m.SettingsPage }));
const loadInviteGatePage = () => import('@/src/pages/InviteGatePage').then((m) => ({ default: m.InviteGatePage }));
const loadSaleModal = () => import('@/src/components/SaleModal').then((m) => ({ default: m.SaleModal }));
const loadPaymentModal = () => import('@/src/components/PaymentModal').then((m) => ({ default: m.PaymentModal }));

const BACKGROUND_SCREEN_LOADERS = [
  loadCustomersPage,
  loadSalesPage,
  loadSaleModal,
  loadPaymentModal,
  loadDebtReportPage,
  loadProductsPage,
  loadTeamAccessPage,
  loadSettingsPage,
];

const ProductsPage = lazy(loadProductsPage);
const CustomersPage = lazy(loadCustomersPage);
const SalesPage = lazy(loadSalesPage);
const DebtReportPage = lazy(loadDebtReportPage);
const TeamAccessPage = lazy(loadTeamAccessPage);
const SettingsPage = lazy(loadSettingsPage);
const InviteGatePage = lazy(loadInviteGatePage);
const SaleModal = lazy(loadSaleModal);
const PaymentModal = lazy(loadPaymentModal);

function PageSkeleton() {
  return (
    <div className="space-y-4 animate-pulse py-2">
      <div className="h-6 bg-slate-200/80 rounded w-1/4" />
      <div className="h-28 bg-slate-200/50 rounded-xl" />
      <div className="h-64 bg-slate-200/50 rounded-xl" />
    </div>
  );
}

/**
 * Gerencia o ciclo de vida pós-login: valida vínculo com empresa, exibe tela
 * de convites quando necessário e renderiza a seção ativa do livro-razão.
 */
function AuthenticatedWorkspace() {
  const { authReady, user, hasGmailAccess, authorizeGmailSend, clearGmailAccess, signOutUser } = useAuth();
  const workspace = useWorkspace();

  const [activeSection, setActiveSection] = useState<AppSection>('overview');
  const [reportCustomerId, setReportCustomerId] = useState<string>('');
  const [productionCatalogsWorkspaceId, setProductionCatalogsWorkspaceId] = useState<string | null>(null);
  const autoRedirectedEmptyMasterRef = useRef(false);

  const needsProductionCatalogs = activeSection === 'products' || activeSection === 'settings';
  const productionCatalogsEnabled =
    needsProductionCatalogs ||
    (Boolean(workspace.activeWorkspaceId) && productionCatalogsWorkspaceId === workspace.activeWorkspaceId);

  useEffect(() => {
    if (needsProductionCatalogs && workspace.activeWorkspaceId) {
      setProductionCatalogsWorkspaceId((prev) =>
        prev === workspace.activeWorkspaceId ? prev : workspace.activeWorkspaceId
      );
    }
  }, [needsProductionCatalogs, workspace.activeWorkspaceId]);

  const ledger = useLedgerData(workspace.activeWorkspaceId, workspace.activeRole, {
    includeProductionCatalogs: productionCatalogsEnabled,
  });

  const canPreloadSecondaryScreens = Boolean(
    authReady &&
      user &&
      workspace.ready &&
      (workspace.isMaster || workspace.memberships.length > 0) &&
      !ledger.overviewLoading
  );

  useBackgroundScreenPreload({
    enabled: canPreloadSecondaryScreens,
    contextKey: workspace.activeWorkspaceId,
    loaders: BACKGROUND_SCREEN_LOADERS,
    onBackgroundReady: () => {
      if (workspace.activeWorkspaceId) {
        setProductionCatalogsWorkspaceId((prev) =>
          prev === workspace.activeWorkspaceId ? prev : workspace.activeWorkspaceId
        );
      }
    },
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

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [activeSection]);

  useEffect(() => {
    if (!workspace.ready) return;
    if (workspace.isMaster && workspace.memberships.length === 0) {
      if (!autoRedirectedEmptyMasterRef.current) {
        autoRedirectedEmptyMasterRef.current = true;
        setActiveSection(workspace.pendingInvites.length > 0 ? 'team' : 'settings');
      }
    } else if (workspace.memberships.length > 0) {
      autoRedirectedEmptyMasterRef.current = false;
    }
  }, [workspace.ready, workspace.isMaster, workspace.memberships.length, workspace.pendingInvites.length]);

  function navigateToSection(section: AppSection) {
    setActiveSection(section);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  const [saleModalState, setSaleModalState] = useState<{ open: boolean; customerId?: string; saleId?: string }>({
    open: false,
  });
  const [lastSaleCustomerId, setLastSaleCustomerId] = useState<string>('');
  const [paymentModalState, setPaymentModalState] = useState<{ open: boolean; customerId?: string }>({
    open: false,
  });

  const persistedNavState = useMemo(
    () => ({
      activeSection,
      reportCustomerId,
      lastSaleCustomerId,
      saleModalState,
      paymentModalState,
    }),
    [activeSection, reportCustomerId, lastSaleCustomerId, saleModalState, paymentModalState]
  );

  const restoreNavState = useCallback((saved: typeof persistedNavState) => {
    if (!saved || typeof saved !== 'object') return;
    if (saved.activeSection) setActiveSection(saved.activeSection);
    if (typeof saved.reportCustomerId === 'string') setReportCustomerId(saved.reportCustomerId);
    if (typeof saved.lastSaleCustomerId === 'string') setLastSaleCustomerId(saved.lastSaleCustomerId);
    if (saved.saleModalState && typeof saved.saleModalState.open === 'boolean') {
      setSaleModalState(saved.saleModalState);
    }
    if (saved.paymentModalState && typeof saved.paymentModalState.open === 'boolean') {
      setPaymentModalState(saved.paymentModalState);
    }
  }, []);

  usePersistOnHide('contacerta:nav:workspace', persistedNavState, restoreNavState, {
    enabled: Boolean(user && workspace.ready),
  });

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-sm text-slate-500">Carregando sessão...</div>
      </div>
    );
  }

  if (!user) {
    return <LoginPage />;
  }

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

  function openReportForCustomer(customerId: string) {
    setReportCustomerId(customerId);
    navigateToSection('report');
  }

  const editingSale = saleModalState.saleId
    ? ledger.sales.find((s) => s.id === saleModalState.saleId) ?? null
    : null;
  const editingSaleItems = editingSale
    ? ledger.saleItems.filter((item) => item.saleId === editingSale.id)
    : [];

  const hasAnyData =
    ledger.products.length > 0 ||
    ledger.customers.length > 0 ||
    ledger.sales.length > 0 ||
    ledger.payments.length > 0;

  const hasActiveWorkspace = Boolean(workspace.activeWorkspaceId);
  const canEditActiveWorkspace = Boolean(hasActiveWorkspace && ledger.canEdit);

  return (
    <AppShell
      activeSection={activeSection}
      onNavigate={navigateToSection}
      onNewSale={() => setSaleModalState({ open: true })}
      user={user}
      isMaster={workspace.isMaster}
      canEdit={canEditActiveWorkspace}
      activeWorkspaceId={workspace.activeWorkspaceId}
      activeWorkspaceName={workspace.activeWorkspace?.name ?? 'ContaCerta'}
      activeRole={workspace.activeRole}
      memberships={workspace.memberships}
      pendingInvitesCount={workspace.pendingInvites.length}
      onSelectWorkspace={workspace.selectWorkspace}
      onSignOut={signOutUser}
    >
      {!hasActiveWorkspace && activeSection !== 'team' && activeSection !== 'settings' ? (
        <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 text-center space-y-4 max-w-lg mx-auto my-6">
          <div className="w-11 h-11 rounded-xl bg-slate-100 text-slate-800 flex items-center justify-center mx-auto">
            <Building2 className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-slate-900">Nenhuma empresa cadastrada</h2>
            <p className="text-sm text-slate-600">
              Crie uma empresa em Configurações para começar a gerenciar produtos, clientes e contas a receber.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigateToSection('settings')}
            className="min-h-[44px] inline-flex items-center justify-center px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors"
          >
            Ir para Configurações
          </button>
        </div>
      ) : (
        <>
          {activeSection === 'overview' && (
            <OverviewPage
              loading={ledger.overviewLoading}
              canEdit={canEditActiveWorkspace}
              workspaceName={workspace.activeWorkspace?.name ?? 'ContaCerta'}
              workspacePixKey={workspace.activeWorkspace?.pixKey ?? ''}
              balances={ledger.customerBalances}
              pendingInvites={workspace.pendingInvites}
              hasAnyData={hasAnyData}
              hasTruncatedHistory={ledger.hasTruncatedHistory}
              loadingOlderHistory={ledger.loadingOlderHistory}
              onLoadOlderHistory={ledger.loadOlderHistory}
              onNavigate={navigateToSection}
              onOpenReport={openReportForCustomer}
              onNewSale={(customerId) => setSaleModalState({ open: true, customerId })}
              onRecordPayment={(customerId) => setPaymentModalState({ open: true, customerId })}
              onShareWhatsApp={debtShare.shareCustomerDebt}
              sharingCustomerId={debtShare.sharingCustomerId}
              onCreateCustomer={ledger.createCustomer}
              onAcceptInvite={workspace.acceptInvite}
              onSeedSampleData={ledger.seedSampleData}
            />
          )}

          {activeSection === 'products' && (
            <Suspense fallback={<PageSkeleton />}>
              <ProductsPage
                loading={ledger.loading}
                canEdit={canEditActiveWorkspace}
                products={ledger.products}
                categories={ledger.categories}
                customUnits={ledger.customUnits}
                ingredients={ledger.ingredients}
                ingredientPriceHistory={ledger.ingredientPriceHistory}
                recipeItems={ledger.recipeItems}
                kitItems={ledger.kitItems}
                loadingPriceHistory={ledger.loadingPriceHistory}
                onLoadIngredientHistory={ledger.loadIngredientPriceHistory}
                onSaveProductWithRecipe={ledger.saveProductWithRecipe}
                onSaveProductWithKit={ledger.saveProductWithKit}
                onToggleActive={ledger.toggleProductActive}
                onToggleShowInSales={ledger.toggleProductShowInSales}
                onDeleteProduct={ledger.deleteProduct}
                onCreateCategory={ledger.createCategory}
                onCreateCustomUnit={ledger.createCustomUnit}
                onCreateIngredient={ledger.createIngredient}
                onUpdateIngredient={ledger.updateIngredient}
                onDeleteIngredient={ledger.deleteIngredient}
                onRegisterIngredientsPurchase={ledger.registerIngredientsPurchase}
              />
            </Suspense>
          )}

          {activeSection === 'customers' && (
            <Suspense fallback={<PageSkeleton />}>
              <CustomersPage
                loading={ledger.loading}
                canEdit={canEditActiveWorkspace}
                workspaceName={workspace.activeWorkspace?.name ?? 'ContaCerta'}
                workspacePixKey={workspace.activeWorkspace?.pixKey ?? ''}
                balances={ledger.customerBalances}
                onCreateCustomer={ledger.createCustomer}
                onUpdateCustomer={ledger.updateCustomer}
                onDeleteCustomer={ledger.deleteCustomer}
                onNewSale={(customerId) => setSaleModalState({ open: true, customerId })}
                onOpenReport={openReportForCustomer}
                onRecordPayment={(customerId) => setPaymentModalState({ open: true, customerId })}
                onShareWhatsApp={debtShare.shareCustomerDebt}
                sharingCustomerId={debtShare.sharingCustomerId}
                hasTruncatedHistory={ledger.hasTruncatedHistory}
                loadingOlderHistory={ledger.loadingOlderHistory}
                onLoadOlderHistory={ledger.loadOlderHistory}
              />
            </Suspense>
          )}

          {activeSection === 'sales' && (
            <Suspense fallback={<PageSkeleton />}>
              <SalesPage
                loading={ledger.loading}
                canEdit={canEditActiveWorkspace}
                balances={ledger.customerBalances}
                products={ledger.products}
                sales={ledger.sales}
                saleItems={ledger.saleItems}
                payments={ledger.payments}
                paymentMethods={ledger.paymentMethods}
                onNewSale={(customerId) => setSaleModalState({ open: true, customerId })}
                onEditSale={(saleId) => setSaleModalState({ open: true, saleId })}
                onRecordPayment={(customerId) => setPaymentModalState({ open: true, customerId })}
                onOpenReport={openReportForCustomer}
                onCancelSale={ledger.cancelSale}
                onDeleteSale={ledger.deleteSaleWithItems}
                onDeletePayment={ledger.deletePayment}
                hasTruncatedHistory={ledger.hasTruncatedHistory}
                loadingOlderHistory={ledger.loadingOlderHistory}
                onLoadOlderHistory={ledger.loadOlderHistory}
              />
            </Suspense>
          )}

          {activeSection === 'report' && (
            <Suspense fallback={<PageSkeleton />}>
              <DebtReportPage
                loading={ledger.loading}
                canEdit={canEditActiveWorkspace}
                workspaceName={workspace.activeWorkspace?.name ?? 'Minha Empresa'}
                workspaceLogo={workspace.workspaceLogo}
                workspacePixKey={workspace.activeWorkspace?.pixKey ?? ''}
                balances={ledger.customerBalances}
                sales={ledger.sales}
                saleItems={ledger.saleItems}
                payments={ledger.payments}
                paymentMethods={ledger.paymentMethods}
                selectedCustomerId={reportCustomerId}
                onSelectCustomer={setReportCustomerId}
                onRecordPayment={(customerId) => setPaymentModalState({ open: true, customerId })}
                onEditSale={(saleId) => setSaleModalState({ open: true, saleId })}
                hasTruncatedHistory={ledger.hasTruncatedHistory}
                loadingOlderHistory={ledger.loadingOlderHistory}
                onLoadOlderHistory={ledger.loadOlderHistory}
                onRecordContact={ledger.recordCustomerContact}
              />
            </Suspense>
          )}
        </>
      )}

      {activeSection === 'team' && (
        <Suspense fallback={<PageSkeleton />}>
          <TeamAccessPage
            currentUid={user.uid}
            currentUserEmail={user.email ?? ''}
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
            onAuthorizeGmailSend={authorizeGmailSend}
            onClearGmailAccess={clearGmailAccess}
            onNavigateToSettings={() => navigateToSection('settings')}
          />
        </Suspense>
      )}

      {activeSection === 'settings' && (
        <Suspense fallback={<PageSkeleton />}>
          <SettingsPage
            currentUserEmail={user.email ?? ''}
            isMaster={workspace.isMaster}
            activeWorkspace={workspace.activeWorkspace}
            workspaceLogo={workspace.workspaceLogo}
            logoSaving={workspace.logoSaving}
            onUpdateWorkspaceLogo={workspace.saveWorkspaceLogo}
            activeRole={workspace.activeRole}
            memberships={workspace.memberships}
            products={ledger.products}
            categories={ledger.categories}
            customUnits={ledger.customUnits}
            paymentMethods={ledger.paymentMethods}
            ingredients={ledger.ingredients}
            ingredientPriceHistory={ledger.ingredientPriceHistory}
            recipeItems={ledger.recipeItems}
            kitItems={ledger.kitItems}
            customers={ledger.customers}
            sales={ledger.sales}
            saleItems={ledger.saleItems}
            payments={ledger.payments}
            syncingHistory={ledger.syncingHistory}
            hasLargeHistory={ledger.hasLargeHistory}
            onRefreshHistory={ledger.refreshFullHistory}
            onCreateCategory={ledger.createCategory}
            onUpdateCategory={ledger.updateCategory}
            onDeleteCategory={ledger.deleteCategory}
            onCreateCustomUnit={ledger.createCustomUnit}
            onUpdateCustomUnit={ledger.updateCustomUnit}
            onDeleteCustomUnit={ledger.deleteCustomUnit}
            onCreatePaymentMethod={ledger.createPaymentMethod}
            onUpdatePaymentMethod={ledger.updatePaymentMethod}
            onDeletePaymentMethod={ledger.deletePaymentMethod}
            onInitializeDefaultCatalogs={ledger.initializeDefaultCatalogs}
            onSelectWorkspace={workspace.selectWorkspace}
            onCreateWorkspace={workspace.createWorkspace}
            onDeleteWorkspace={workspace.deleteWorkspace}
            onUpdateWorkspaceDetails={workspace.updateWorkspaceDetails}
            cloudErrorLogs={workspace.cloudErrorLogs}
            onClearCloudErrorLogs={workspace.clearCloudErrorLogs}
            hasTruncatedHistory={ledger.hasTruncatedHistory}
            loadingOlderHistory={ledger.loadingOlderHistory}
            onLoadOlderHistory={ledger.loadOlderHistory}
            onLoadIngredientPriceHistory={ledger.loadIngredientPriceHistory}
            onImportWorkspaceBackup={ledger.importWorkspaceBackup}
          />
        </Suspense>
      )}

      {canEditActiveWorkspace &&
        saleModalState.open &&
        !(saleModalState.saleId && !editingSale && ledger.loading) && (
        <Suspense fallback={null}>
          <SaleModal
            open={saleModalState.open}
            onClose={() => setSaleModalState({ open: false })}
            balances={ledger.customerBalances}
            products={ledger.products}
            categories={ledger.categories}
            customUnits={ledger.customUnits}
            paymentMethods={ledger.paymentMethods}
            initialCustomerId={saleModalState.customerId}
            lastCustomerId={lastSaleCustomerId}
            editingSale={editingSale}
            editingSaleItems={editingSaleItems}
            onCreateSale={ledger.createCreditSale}
            onUpdateSale={ledger.updateCreditSale}
            onDeleteSale={ledger.deleteSaleWithItems}
            onCreateCustomer={ledger.createCustomer}
            onCreateProduct={ledger.createProduct}
            onCreateCategory={ledger.createCategory}
            onCreateCustomUnit={ledger.createCustomUnit}
            onSaleCustomerUsed={setLastSaleCustomerId}
          />
        </Suspense>
      )}

      {canEditActiveWorkspace && paymentModalState.open && (
        <Suspense fallback={null}>
          <PaymentModal
            open={paymentModalState.open}
            onClose={() => setPaymentModalState({ open: false })}
            balances={ledger.customerBalances}
            paymentMethods={ledger.paymentMethods}
            initialCustomerId={paymentModalState.customerId}
            onCreatePayment={ledger.createPayment}
          />
        </Suspense>
      )}

      <DebtShareModal
        shareModal={debtShare.shareModal}
        copiedImage={debtShare.copiedImage}
        onClose={debtShare.closeShareModal}
        onCopyImage={debtShare.handleCopyModalImage}
      />

      {debtShare.actionFeedback && (
        <div className="no-print fixed bottom-20 left-4 right-4 sm:left-auto sm:right-6 sm:bottom-6 z-50 max-w-md">
          <div
            className={`p-3 text-sm rounded-lg border shadow-lg flex items-center justify-between gap-3 ${
              debtShare.actionFeedback.type === 'error'
                ? 'text-red-800 bg-red-50 border-red-200'
                : 'text-emerald-800 bg-emerald-50 border-emerald-200'
            }`}
          >
            <span>{debtShare.actionFeedback.text}</span>
            <button
              type="button"
              onClick={() => debtShare.setActionFeedback(null)}
              className="text-slate-500 hover:text-slate-800 p-1"
              aria-label="Fechar mensagem"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </AppShell>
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
