import { Suspense } from 'react';
import { PageSkeleton } from '@/src/components/app/PageSkeleton';
import { CustomersPage, ProductsPage } from '@/src/components/app/WorkspaceLazyRegistry';
import type { useCustomerDebtShare } from '@/src/hooks/useCustomerDebtShare';
import type { useLedgerData } from '@/src/hooks/useLedgerData';
import type { useWorkspace } from '@/src/hooks/useWorkspace';
import type { useAppWorkspaceNavigation } from '@/src/hooks/useAppWorkspaceNavigation';
import { OverviewPage } from '@/src/pages/OverviewPage';

interface WorkspaceCoreSectionsProps {
  workspace: ReturnType<typeof useWorkspace>;
  ledger: ReturnType<typeof useLedgerData>;
  debtShare: ReturnType<typeof useCustomerDebtShare>;
  nav: ReturnType<typeof useAppWorkspaceNavigation>;
  canEdit: boolean;
  hasAnyData: boolean;
}

/** Renderiza as telas principais do livro-razão: Visão Geral, Produtos e Clientes. */
export function WorkspaceCoreSections(props: WorkspaceCoreSectionsProps) {
  const { workspace, ledger, debtShare, nav, canEdit, hasAnyData } = props;
  const workspaceName = workspace.activeWorkspace?.name ?? 'ContaCerta';
  const workspacePixKey = workspace.activeWorkspace?.pixKey ?? '';

  return (
    <>
      {nav.activeSection === 'overview' && (
        <OverviewPage
          loading={ledger.overviewLoading}
          canEdit={canEdit}
          workspaceName={workspaceName}
          workspacePixKey={workspacePixKey}
          balances={ledger.customerBalances}
          pendingInvites={workspace.pendingInvites}
          hasAnyData={hasAnyData}
          hasTruncatedHistory={ledger.hasTruncatedHistory}
          loadingOlderHistory={ledger.loadingOlderHistory}
          onLoadOlderHistory={ledger.loadOlderHistory}
          onNavigate={nav.navigateToSection}
          onOpenReport={nav.openReportForCustomer}
          onNewSale={(customerId) => nav.setSaleModalState({ open: true, customerId })}
          onRecordPayment={(customerId) => nav.setPaymentModalState({ open: true, customerId })}
          onShareWhatsApp={debtShare.shareCustomerDebt}
          sharingCustomerId={debtShare.sharingCustomerId}
          onCreateCustomer={ledger.createCustomer}
          onAcceptInvite={workspace.acceptInvite}
          onSeedSampleData={ledger.seedSampleData}
        />
      )}

      {nav.activeSection === 'products' && (
        <Suspense fallback={<PageSkeleton />}>
          <ProductsPage
            loading={ledger.loading}
            canEdit={canEdit}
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

      {nav.activeSection === 'customers' && (
        <Suspense fallback={<PageSkeleton />}>
          <CustomersPage
            loading={ledger.loading}
            canEdit={canEdit}
            workspaceName={workspaceName}
            workspacePixKey={workspacePixKey}
            balances={ledger.customerBalances}
            onCreateCustomer={ledger.createCustomer}
            onUpdateCustomer={ledger.updateCustomer}
            onDeleteCustomer={ledger.deleteCustomer}
            onNewSale={(customerId) => nav.setSaleModalState({ open: true, customerId })}
            onOpenReport={nav.openReportForCustomer}
            onRecordPayment={(customerId) => nav.setPaymentModalState({ open: true, customerId })}
            onShareWhatsApp={debtShare.shareCustomerDebt}
            sharingCustomerId={debtShare.sharingCustomerId}
            hasTruncatedHistory={ledger.hasTruncatedHistory}
            loadingOlderHistory={ledger.loadingOlderHistory}
            onLoadOlderHistory={ledger.loadOlderHistory}
          />
        </Suspense>
      )}
    </>
  );
}
