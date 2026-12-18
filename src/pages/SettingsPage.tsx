import { SettingsBackupAndLogs } from '@/src/components/settings/SettingsBackupAndLogs';
import { SettingsCatalogsContainer } from '@/src/components/settings/SettingsCatalogsContainer';
import { SettingsEmptyWorkspaceCard } from '@/src/components/settings/SettingsEmptyWorkspaceCard';
import { SettingsWorkspacesSection } from '@/src/components/SettingsWorkspacesSection';
import { useSettingsManager } from '@/src/hooks/useSettingsManager';
import type { SettingsPageProps } from '@/src/types/settingsPage';

/**
 * Página de Configurações da Empresa, Cadastros Auxiliares, Backup/Restauração e Log de Erros.
 */
export function SettingsPage(props: SettingsPageProps) {
  const {
    currentUserEmail = '', isMaster, activeWorkspace, workspaceLogo, logoSaving,
    onUpdateWorkspaceLogo, activeRole, memberships, products, categories = [],
    customUnits = [], paymentMethods = [], ingredients = [], ingredientPriceHistory = [],
    recipeItems = [], kitItems = [], customers, sales, saleItems, payments,
    syncingHistory, hasLargeHistory, onRefreshHistory, onCreateCategory,
    onUpdateCategory, onDeleteCategory, onCreateCustomUnit, onUpdateCustomUnit,
    onDeleteCustomUnit, onCreatePaymentMethod, onUpdatePaymentMethod,
    onDeletePaymentMethod, onInitializeDefaultCatalogs, onSelectWorkspace,
    onCreateWorkspace, onDeleteWorkspace, onUpdateWorkspaceDetails,
    cloudErrorLogs = [], onClearCloudErrorLogs, hasTruncatedHistory,
    loadingOlderHistory, onLoadOlderHistory, onLoadIngredientPriceHistory,
    onImportWorkspaceBackup,
  } = props;
  const settings = useSettingsManager({
    isMaster, activeWorkspace, activeRole, products, categories, customUnits,
    paymentMethods, ingredients, ingredientPriceHistory, recipeItems, kitItems,
    customers, sales, saleItems, payments, cloudErrorLogs, onUpdateWorkspaceLogo,
    onCreateCategory, onUpdateCategory, onDeleteCategory, onCreateCustomUnit,
    onUpdateCustomUnit, onDeleteCustomUnit, onCreatePaymentMethod,
    onUpdatePaymentMethod, onDeletePaymentMethod, onInitializeDefaultCatalogs,
    onCreateWorkspace, onDeleteWorkspace, onUpdateWorkspaceDetails,
    onClearCloudErrorLogs, onLoadIngredientPriceHistory, onImportWorkspaceBackup,
  });

  return (
    <div className="flex flex-col gap-6">
      <div className="hidden md:block">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Configurações</h1>
        <p className="text-sm text-slate-600 mt-1">
          Gerencie empresas, cadastros auxiliares, backups de dados e registros de diagnóstico.
        </p>
      </div>

      <SettingsWorkspacesSection
        currentUserEmail={currentUserEmail}
        isMaster={isMaster}
        isAdmin={settings.isAdmin}
        activeWorkspace={activeWorkspace}
        workspaceLogo={workspaceLogo}
        logoSaving={logoSaving}
        activeRole={activeRole}
        memberships={memberships}
        newCompanyName={settings.newCompanyName}
        setNewCompanyName={settings.setNewCompanyName}
        newCompanyPixKey={settings.newCompanyPixKey}
        setNewCompanyPixKey={settings.setNewCompanyPixKey}
        creatingCompany={settings.creatingCompany}
        createCompanyError={settings.createCompanyError}
        createCompanySuccess={settings.createCompanySuccess}
        confirmDeleteWorkspaceId={settings.confirmDeleteWorkspaceId}
        setConfirmDeleteWorkspaceId={settings.setConfirmDeleteWorkspaceId}
        deletingWorkspaceId={settings.deletingWorkspaceId}
        deleteCompanyError={settings.deleteCompanyError}
        setDeleteCompanyError={settings.setDeleteCompanyError}
        deleteCompanySuccess={settings.deleteCompanySuccess}
        companyName={settings.companyName}
        setCompanyName={settings.setCompanyName}
        companyPixKey={settings.companyPixKey}
        setCompanyPixKey={settings.setCompanyPixKey}
        savingName={settings.savingName}
        nameFeedback={settings.nameFeedback}
        logoError={settings.logoError}
        logoSuccess={settings.logoSuccess}
        logoInputRef={settings.logoInputRef}
        onSelectWorkspace={onSelectWorkspace}
        onCreateCompany={settings.handleCreateCompany}
        onDeleteCompany={settings.handleDeleteCompany}
        onSaveName={settings.handleSaveName}
        onLogoFileChange={settings.handleLogoFileChange}
        onRemoveLogo={settings.handleRemoveLogo}
      />

      {!activeWorkspace ? (
        <SettingsEmptyWorkspaceCard isMaster={isMaster} />
      ) : (
        <SettingsCatalogsContainer
          settings={settings}
          canInitializeDefaults={Boolean(onInitializeDefaultCatalogs)}
          canCreateCategory={Boolean(onCreateCategory)}
          canCreateUnit={Boolean(onCreateCustomUnit)}
          canCreatePaymentMethod={Boolean(onCreatePaymentMethod)}
          categories={categories}
          customUnits={customUnits}
          paymentMethods={paymentMethods}
          products={products}
          ingredients={ingredients}
          recipeItems={recipeItems}
          payments={payments}
        />
      )}

      <SettingsBackupAndLogs
        settings={settings}
        hasActiveWorkspace={Boolean(activeWorkspace)}
        customersCount={customers.length}
        productsCount={products.length}
        ingredientsCount={ingredients.length}
        salesCount={sales.length}
        saleItemsCount={saleItems.length}
        paymentsCount={payments.length}
        hasLargeHistory={hasLargeHistory}
        syncingHistory={syncingHistory}
        hasTruncatedHistory={hasTruncatedHistory}
        loadingOlderHistory={loadingOlderHistory}
        canImportBackup={Boolean(settings.canEditCatalogs && onImportWorkspaceBackup)}
        onRefreshHistory={onRefreshHistory}
        onLoadOlderHistory={onLoadOlderHistory}
      />
    </div>
  );
}
