/**
 * Componente raiz autenticado do ContaCerta.
 * Coordena o controle de acesso por empresa, aceitação de convites pendentes,
 * navegação entre módulos (Visão Geral, Produtos, Clientes, Vendas, Relatórios e Equipe)
 * e abertura global dos modais de venda e pagamento.
 */
import { useEffect, useRef, useState } from 'react';
import { Building2, Check, LogOut, ShieldAlert, X } from 'lucide-react';
import { AppShell, type AppSection } from '@/src/components/AppShell';
import { CustomerDebtReportView } from '@/src/components/CustomerDebtReportView';
import { CustomersView } from '@/src/components/CustomersView';
import { ErrorBoundary } from '@/src/components/ErrorBoundary';
import { LoginScreen } from '@/src/components/LoginScreen';
import { OverviewView } from '@/src/components/OverviewView';
import { PaymentModal } from '@/src/components/PaymentModal';
import { ProductsView } from '@/src/components/ProductsView';
import { SaleModal } from '@/src/components/SaleModal';
import { SalesAndReceivablesView } from '@/src/components/SalesAndReceivablesView';
import { TeamAccessView } from '@/src/components/TeamAccessView';
import { FirebaseProvider, useAuth } from '@/src/context/AuthContext';
import { useLedgerData } from '@/src/hooks/useLedgerData';
import { useWorkspace } from '@/src/hooks/useWorkspace';
import { WORKSPACE_ROLE_LABELS } from '@/src/lib/ledger';

/**
 * Gerencia o ciclo de vida pós-login: valida vínculo com empresa, exibe tela
 * de convites quando necessário e renderiza a seção ativa do livro-razão.
 */
function AuthenticatedWorkspace() {
  const { authReady, user, hasGmailAccess, authorizeGmailSend, clearGmailAccess, signOutUser } = useAuth();
  const workspace = useWorkspace();
  const ledger = useLedgerData(workspace.activeWorkspaceId, workspace.activeRole);

  const [activeSection, setActiveSection] = useState<AppSection>('overview');
  const [reportCustomerId, setReportCustomerId] = useState<string>('');
  const [inviteActionError, setInviteActionError] = useState<string | null>(null);
  const [processingInviteId, setProcessingInviteId] = useState<string | null>(null);
  const autoRedirectedEmptyMasterRef = useRef(false);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [activeSection]);

  useEffect(() => {
    if (!workspace.ready) return;
    if (workspace.isMaster && workspace.memberships.length === 0) {
      if (!autoRedirectedEmptyMasterRef.current) {
        autoRedirectedEmptyMasterRef.current = true;
        setActiveSection('team');
      }
    } else if (workspace.memberships.length > 0) {
      autoRedirectedEmptyMasterRef.current = false;
    }
  }, [workspace.ready, workspace.isMaster, workspace.memberships.length]);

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

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-sm text-slate-500">Carregando sessão...</div>
      </div>
    );
  }

  if (!user) {
    return <LoginScreen />;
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
      <div className="min-h-screen bg-slate-50 flex flex-col">
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between gap-4">
          <span className="font-display text-lg font-bold tracking-tight text-slate-900">ContaCerta</span>
          <div className="flex items-center gap-3 min-w-0">
            <span className="hidden sm:inline text-xs text-slate-500 truncate">{user.email}</span>
            <button
              type="button"
              onClick={() => void signOutUser()}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sair da conta
            </button>
          </div>
        </header>

        <main className="flex-1 flex items-center justify-center p-4 sm:p-6">
          <div className="w-full max-w-lg bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-sm space-y-5">
            {workspace.pendingInvites.length > 0 ? (
              <>
                <div className="space-y-1">
                  <h1 className="text-xl font-bold tracking-tight text-slate-900">Convite de acesso encontrado</h1>
                  <p className="text-sm text-slate-600">
                    Você possui {workspace.pendingInvites.length === 1 ? 'um convite pendente' : `${workspace.pendingInvites.length} convites pendentes`} para a conta{' '}
                    <span className="font-mono text-xs text-slate-900">{user.email}</span>.
                  </p>
                </div>

                {inviteActionError && (
                  <div className="p-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg">
                    {inviteActionError}
                  </div>
                )}

                <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl px-4">
                  {workspace.pendingInvites.map((invite) => {
                    const isBusy = processingInviteId === invite.id;
                    return (
                      <div key={invite.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 truncate">{invite.workspaceName}</p>
                          <p className="text-xs text-slate-500 truncate">
                            Convidado por {invite.invitedByEmail} · Perfil: {WORKSPACE_ROLE_LABELS[invite.role]}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={async () => {
                              setInviteActionError(null);
                              setProcessingInviteId(invite.id);
                              try {
                                await workspace.declineInvite(invite.id);
                              } catch (err) {
                                setInviteActionError(err instanceof Error ? err.message : 'Erro ao recusar convite.');
                              } finally {
                                setProcessingInviteId(null);
                              }
                            }}
                            className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg disabled:opacity-60"
                          >
                            <X className="w-3.5 h-3.5" />
                            Recusar
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={async () => {
                              setInviteActionError(null);
                              setProcessingInviteId(invite.id);
                              try {
                                await workspace.acceptInvite(invite);
                              } catch (err) {
                                setInviteActionError(err instanceof Error ? err.message : 'Erro ao aceitar convite.');
                              } finally {
                                setProcessingInviteId(null);
                              }
                            }}
                            className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg disabled:opacity-60"
                          >
                            <Check className="w-3.5 h-3.5" />
                            {isBusy ? 'Confirmando...' : 'Aceitar Acesso'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            ) : (
              <>
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-800 flex items-center justify-center shrink-0">
                    <ShieldAlert className="w-5 h-5" />
                  </div>
                  <div className="space-y-1">
                    <h1 className="text-xl font-bold tracking-tight text-slate-900">
                      Acesso restrito a usuários convidados
                    </h1>
                    <p className="text-sm text-slate-600 leading-relaxed">
                      A conta <span className="font-mono text-xs text-slate-900">{user.email}</span> ainda não possui convite ativo em nenhuma empresa.
                    </p>
                  </div>
                </div>

                <p className="text-xs text-slate-500 leading-relaxed">
                  Solicite ao administrador responsável ou ao usuário Master que envie um convite para o seu e-mail Google acima. Assim que o convite for criado, recarregue esta tela para aceitar o acesso.
                </p>

                <button
                  type="button"
                  onClick={() => void signOutUser()}
                  className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-xl transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                  Sair e trocar de conta
                </button>
              </>
            )}
          </div>
        </main>
      </div>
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
      {!hasActiveWorkspace && activeSection !== 'team' ? (
        <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 text-center space-y-4 max-w-lg mx-auto my-6">
          <div className="w-11 h-11 rounded-xl bg-slate-100 text-slate-800 flex items-center justify-center mx-auto">
            <Building2 className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-slate-900">Nenhuma empresa cadastrada</h2>
            <p className="text-sm text-slate-600">
              Crie uma empresa em Equipe e Acesso para começar a gerenciar produtos, clientes e contas a receber.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigateToSection('team')}
            className="min-h-[44px] inline-flex items-center justify-center px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors"
          >
            Ir para Equipe e Acesso
          </button>
        </div>
      ) : (
        <>
          {activeSection === 'overview' && (
            <OverviewView
              loading={ledger.loading}
              canEdit={canEditActiveWorkspace}
              balances={ledger.customerBalances}
              pendingInvites={workspace.pendingInvites}
              hasAnyData={hasAnyData}
              onNavigate={navigateToSection}
              onOpenReport={openReportForCustomer}
              onNewSale={(customerId) => setSaleModalState({ open: true, customerId })}
              onRecordPayment={(customerId) => setPaymentModalState({ open: true, customerId })}
              onCreateCustomer={ledger.createCustomer}
              onAcceptInvite={workspace.acceptInvite}
              onSeedSampleData={ledger.seedSampleData}
            />
          )}

          {activeSection === 'products' && (
            <ProductsView
              loading={ledger.loading}
              canEdit={canEditActiveWorkspace}
              products={ledger.products}
              categories={ledger.categories}
              customUnits={ledger.customUnits}
              ingredients={ledger.ingredients}
              ingredientPriceHistory={ledger.ingredientPriceHistory}
              recipeItems={ledger.recipeItems}
              kitItems={ledger.kitItems}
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
          )}

          {activeSection === 'customers' && (
            <CustomersView
              loading={ledger.loading}
              canEdit={canEditActiveWorkspace}
              balances={ledger.customerBalances}
              onCreateCustomer={ledger.createCustomer}
              onUpdateCustomer={ledger.updateCustomer}
              onDeleteCustomer={ledger.deleteCustomer}
              onOpenReport={openReportForCustomer}
              onRecordPayment={(customerId) => setPaymentModalState({ open: true, customerId })}
            />
          )}

          {activeSection === 'sales' && (
            <SalesAndReceivablesView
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
            />
          )}

          {activeSection === 'report' && (
            <CustomerDebtReportView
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
            />
          )}
        </>
      )}

      {activeSection === 'team' && (
        <TeamAccessView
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
          workspaceLogo={workspace.workspaceLogo}
          logoSaving={workspace.logoSaving}
          onUpdateWorkspaceLogo={workspace.saveWorkspaceLogo}
          activeRole={workspace.activeRole}
          memberships={workspace.memberships}
          members={workspace.members}
          pendingInvites={workspace.pendingInvites}
          sentInvites={workspace.sentInvites}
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
          onInviteMember={workspace.inviteMember}
          onAcceptInvite={workspace.acceptInvite}
          onDeclineInvite={workspace.declineInvite}
          onCancelInvite={workspace.cancelInvite}
          onUpdateMemberRole={workspace.updateMemberRole}
          onRemoveMember={workspace.removeMember}
          cloudErrorLogs={workspace.cloudErrorLogs}
          onClearCloudErrorLogs={workspace.clearCloudErrorLogs}
          onAuthorizeGmailSend={authorizeGmailSend}
          onClearGmailAccess={clearGmailAccess}
        />
      )}

      {canEditActiveWorkspace && saleModalState.open && (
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
      )}

      {canEditActiveWorkspace && paymentModalState.open && (
        <PaymentModal
          open={paymentModalState.open}
          onClose={() => setPaymentModalState({ open: false })}
          balances={ledger.customerBalances}
          paymentMethods={ledger.paymentMethods}
          initialCustomerId={paymentModalState.customerId}
          onCreatePayment={ledger.createPayment}
        />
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
