import { Suspense } from 'react';
import { PageSkeleton } from '@/src/components/app/PageSkeleton';
import { SettingsPage } from '@/src/components/app/WorkspaceLazyRegistry';
import type { useLedgerData } from '@/src/hooks/useLedgerData';
import type { useWorkspace } from '@/src/hooks/useWorkspace';

interface WorkspaceSettingsSectionProps {
  visible: boolean;
  userEmail: string;
  workspace: ReturnType<typeof useWorkspace>;
  ledger: ReturnType<typeof useLedgerData>;
}

/** Renderiza sob demanda a tela de Configurações da empresa e catálogos. */
export function WorkspaceSettingsSection({
  visible,
  userEmail,
  workspace,
  ledger,
}: WorkspaceSettingsSectionProps) {
  if (!visible) return null;

  return (
    <Suspense fallback={<PageSkeleton />}>
      <SettingsPage
        currentUserEmail={userEmail}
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
  );
}
