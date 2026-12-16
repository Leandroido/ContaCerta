import { Building2 } from 'lucide-react';
import { BackupImportModal } from '@/src/components/BackupImportModal';
import { SettingsBackupSection } from '@/src/components/SettingsBackupSection';
import { SettingsCatalogsSection } from '@/src/components/SettingsCatalogsSection';
import { SettingsErrorLogsSection } from '@/src/components/SettingsErrorLogsSection';
import { SettingsWorkspacesSection } from '@/src/components/SettingsWorkspacesSection';
import { useSettingsManager } from '@/src/hooks/useSettingsManager';
import type { ParsedWorkspaceBackup } from '@/src/utils/databaseRestore';
import type {
  AppErrorLogEntry,
  Customer,
  CustomUnit,
  CustomUnitInput,
  Ingredient,
  IngredientPriceHistoryEntry,
  KitItem,
  Payment,
  Product,
  ProductCategory,
  ProductCategoryInput,
  RecipeItem,
  Sale,
  SaleItem,
  UserMembership,
  Workspace,
  WorkspacePaymentMethod,
  WorkspacePaymentMethodInput,
  WorkspaceRole,
} from '@/src/types/ledger';

interface SettingsPageProps {
  currentUserEmail?: string;
  isMaster: boolean;
  activeWorkspace: Workspace | null;
  workspaceLogo: string | null;
  logoSaving: boolean;
  onUpdateWorkspaceLogo: (dataUrl: string | null) => Promise<void>;
  activeRole: WorkspaceRole;
  memberships: UserMembership[];
  products: Product[];
  categories?: ProductCategory[];
  customUnits?: CustomUnit[];
  paymentMethods?: WorkspacePaymentMethod[];
  ingredients?: Ingredient[];
  ingredientPriceHistory?: IngredientPriceHistoryEntry[];
  recipeItems?: RecipeItem[];
  kitItems?: KitItem[];
  customers: Customer[];
  sales: Sale[];
  saleItems: SaleItem[];
  payments: Payment[];
  syncingHistory: boolean;
  hasLargeHistory: boolean;
  onRefreshHistory: () => Promise<void>;
  onCreateCategory?: (input: ProductCategoryInput) => Promise<ProductCategory>;
  onUpdateCategory?: (categoryId: string, input: ProductCategoryInput) => Promise<void>;
  onDeleteCategory?: (categoryId: string) => Promise<void>;
  onCreateCustomUnit?: (input: CustomUnitInput) => Promise<CustomUnit>;
  onUpdateCustomUnit?: (unitId: string, input: CustomUnitInput) => Promise<void>;
  onDeleteCustomUnit?: (unitId: string) => Promise<void>;
  onCreatePaymentMethod?: (input: WorkspacePaymentMethodInput) => Promise<WorkspacePaymentMethod>;
  onUpdatePaymentMethod?: (methodId: string, input: WorkspacePaymentMethodInput) => Promise<void>;
  onDeletePaymentMethod?: (methodId: string) => Promise<void>;
  onInitializeDefaultCatalogs?: () => Promise<unknown>;
  onSelectWorkspace: (workspaceId: string) => void;
  onCreateWorkspace: (name: string, pixKey?: string) => Promise<string>;
  onDeleteWorkspace: (workspaceId: string) => Promise<void>;
  onUpdateWorkspaceDetails: (name: string, pixKey: string) => Promise<void>;
  cloudErrorLogs?: AppErrorLogEntry[];
  onClearCloudErrorLogs?: () => Promise<void>;
  hasTruncatedHistory?: boolean;
  loadingOlderHistory?: boolean;
  onLoadOlderHistory?: () => Promise<void>;
  onLoadIngredientPriceHistory?: (ingredientId?: string) => Promise<void>;
  onImportWorkspaceBackup?: (
    backup: ParsedWorkspaceBackup,
    mode: 'skip_existing' | 'update_existing'
  ) => Promise<{ importedCount: number; updatedCount: number; skippedCount: number }>;
}

/**
 * Página de Configurações da Empresa, Cadastros Auxiliares, Backup/Restauração e Log de Erros.
 */
export function SettingsPage({
  currentUserEmail = '',
  isMaster,
  activeWorkspace,
  workspaceLogo,
  logoSaving,
  onUpdateWorkspaceLogo,
  activeRole,
  memberships,
  products,
  categories = [],
  customUnits = [],
  paymentMethods = [],
  ingredients = [],
  ingredientPriceHistory = [],
  recipeItems = [],
  kitItems = [],
  customers,
  sales,
  saleItems,
  payments,
  syncingHistory,
  hasLargeHistory,
  onRefreshHistory,
  onCreateCategory,
  onUpdateCategory,
  onDeleteCategory,
  onCreateCustomUnit,
  onUpdateCustomUnit,
  onDeleteCustomUnit,
  onCreatePaymentMethod,
  onUpdatePaymentMethod,
  onDeletePaymentMethod,
  onInitializeDefaultCatalogs,
  onSelectWorkspace,
  onCreateWorkspace,
  onDeleteWorkspace,
  onUpdateWorkspaceDetails,
  cloudErrorLogs = [],
  onClearCloudErrorLogs,
  hasTruncatedHistory,
  loadingOlderHistory,
  onLoadOlderHistory,
  onLoadIngredientPriceHistory,
  onImportWorkspaceBackup,
}: SettingsPageProps) {
  const settings = useSettingsManager({
    isMaster,
    activeWorkspace,
    activeRole,
    products,
    categories,
    customUnits,
    paymentMethods,
    ingredients,
    ingredientPriceHistory,
    recipeItems,
    kitItems,
    customers,
    sales,
    saleItems,
    payments,
    cloudErrorLogs,
    onUpdateWorkspaceLogo,
    onCreateCategory,
    onUpdateCategory,
    onDeleteCategory,
    onCreateCustomUnit,
    onUpdateCustomUnit,
    onDeleteCustomUnit,
    onCreatePaymentMethod,
    onUpdatePaymentMethod,
    onDeletePaymentMethod,
    onInitializeDefaultCatalogs,
    onCreateWorkspace,
    onDeleteWorkspace,
    onUpdateWorkspaceDetails,
    onClearCloudErrorLogs,
    onLoadIngredientPriceHistory,
    onImportWorkspaceBackup,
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
        <div className="bg-white border border-slate-200 rounded-xl p-6 text-center space-y-2">
          <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center mx-auto">
            <Building2 className="w-5 h-5" />
          </div>
          <p className="text-sm font-semibold text-slate-900">Nenhuma empresa selecionada no momento</p>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            {isMaster
              ? 'Use o formulário acima para criar uma empresa ou selecione uma já existente para configurar cadastros auxiliares e backups.'
              : 'Quando um administrador adicionar seu e-mail a uma empresa, as configurações dela aparecerão aqui.'}
          </p>
        </div>
      ) : (
        <>
          <SettingsCatalogsSection
            canEditCatalogs={settings.canEditCatalogs}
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
            catalogTab={settings.catalogTab}
            setCatalogTab={settings.setCatalogTab}
            catalogFeedback={settings.catalogFeedback}
            setCatalogFeedback={settings.setCatalogFeedback}
            initializingCatalogs={settings.initializingCatalogs}
            onImportDefaultCatalogs={settings.handleImportDefaultCatalogs}
            newCategoryName={settings.newCategoryName}
            setNewCategoryName={settings.setNewCategoryName}
            savingCategory={settings.savingCategory}
            editingCategoryId={settings.editingCategoryId}
            setEditingCategoryId={settings.setEditingCategoryId}
            editCategoryName={settings.editCategoryName}
            setEditCategoryName={settings.setEditCategoryName}
            confirmDeleteCategoryId={settings.confirmDeleteCategoryId}
            setConfirmDeleteCategoryId={settings.setConfirmDeleteCategoryId}
            onCreateCategorySubmit={settings.handleCreateCategorySubmit}
            onSaveCategoryEdit={settings.handleSaveCategoryEdit}
            onDeleteCategoryConfirm={settings.handleDeleteCategoryConfirm}
            newUnitCode={settings.newUnitCode}
            setNewUnitCode={settings.setNewUnitCode}
            newUnitLabel={settings.newUnitLabel}
            setNewUnitLabel={settings.setNewUnitLabel}
            newUnitConvQty={settings.newUnitConvQty}
            setNewUnitConvQty={settings.setNewUnitConvQty}
            newUnitConvBase={settings.newUnitConvBase}
            setNewUnitConvBase={settings.setNewUnitConvBase}
            createConversionOptions={settings.createConversionOptions}
            editConversionOptions={settings.editConversionOptions}
            savingUnit={settings.savingUnit}
            editingUnitId={settings.editingUnitId}
            setEditingUnitId={settings.setEditingUnitId}
            editUnitCode={settings.editUnitCode}
            setEditUnitCode={settings.setEditUnitCode}
            editUnitLabel={settings.editUnitLabel}
            setEditUnitLabel={settings.setEditUnitLabel}
            editUnitConvQty={settings.editUnitConvQty}
            setEditUnitConvQty={settings.setEditUnitConvQty}
            editUnitConvBase={settings.editUnitConvBase}
            setEditUnitConvBase={settings.setEditUnitConvBase}
            confirmDeleteUnitId={settings.confirmDeleteUnitId}
            setConfirmDeleteUnitId={settings.setConfirmDeleteUnitId}
            onCreateUnitSubmit={settings.handleCreateUnitSubmit}
            onSaveUnitEdit={settings.handleSaveUnitEdit}
            onDeleteUnitConfirm={settings.handleDeleteUnitConfirm}
            newPmLabel={settings.newPmLabel}
            setNewPmLabel={settings.setNewPmLabel}
            newPmCode={settings.newPmCode}
            setNewPmCode={settings.setNewPmCode}
            newPmActive={settings.newPmActive}
            setNewPmActive={settings.setNewPmActive}
            savingPm={settings.savingPm}
            editingPmId={settings.editingPmId}
            setEditingPmId={settings.setEditingPmId}
            editPmLabel={settings.editPmLabel}
            setEditPmLabel={settings.setEditPmLabel}
            editPmCode={settings.editPmCode}
            setEditPmCode={settings.setEditPmCode}
            editPmActive={settings.editPmActive}
            setEditPmActive={settings.setEditPmActive}
            confirmDeletePmId={settings.confirmDeletePmId}
            setConfirmDeletePmId={settings.setConfirmDeletePmId}
            onCreatePmSubmit={settings.handleCreatePmSubmit}
            onSavePmEdit={settings.handleSavePmEdit}
            onDeletePmConfirm={settings.handleDeletePmConfirm}
          />

          <SettingsBackupSection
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
            backupFeedback={settings.backupFeedback}
            setBackupFeedback={settings.setBackupFeedback}
            onRefreshHistory={onRefreshHistory}
            onLoadOlderHistory={onLoadOlderHistory}
            onExportCsv={settings.handleExportDatabaseCsv}
            onExportSql={settings.handleExportDatabaseSql}
            onOpenImportModal={() => {
              settings.setBackupFeedback(null);
              settings.setImportSummaryResult(null);
              settings.setBackupParseError(null);
              settings.setBackupImportModalOpen(true);
            }}
          />
        </>
      )}

      <SettingsErrorLogsSection
        hasActiveWorkspace={Boolean(activeWorkspace)}
        canManageCloudLogs={settings.canManageCloudLogs}
        currentBuildId={settings.currentBuildId}
        mergedErrorLogs={settings.mergedErrorLogs}
        filteredErrorLogs={settings.filteredErrorLogs}
        errorSearch={settings.errorSearch}
        setErrorSearch={settings.setErrorSearch}
        errorSourceFilter={settings.errorSourceFilter}
        setErrorSourceFilter={settings.setErrorSourceFilter}
        expandedErrorIds={settings.expandedErrorIds}
        setExpandedErrorIds={settings.setExpandedErrorIds}
        copiedErrorLog={settings.copiedErrorLog}
        clearingErrorLogs={settings.clearingErrorLogs}
        errorLogFeedback={settings.errorLogFeedback}
        onCopyErrorLogs={settings.handleCopyErrorLogs}
        onClearErrorLogs={settings.handleClearErrorLogs}
      />

      <BackupImportModal
        open={settings.backupImportModalOpen}
        onClose={() => settings.setBackupImportModalOpen(false)}
        backupImportFile={settings.backupImportFile}
        parsedBackup={settings.parsedBackup}
        backupParseError={settings.backupParseError}
        importMode={settings.importMode}
        setImportMode={settings.setImportMode}
        importingBackup={settings.importingBackup}
        importSummaryResult={settings.importSummaryResult}
        showImportWarnings={settings.showImportWarnings}
        setShowImportWarnings={settings.setShowImportWarnings}
        onFileSelect={settings.handleBackupFileSelect}
        onResetFile={() => {
          settings.setBackupImportFile(null);
          settings.setParsedBackup(null);
          settings.setBackupParseError(null);
          settings.setImportSummaryResult(null);
        }}
        onConfirmImport={settings.handleConfirmImportBackup}
      />
    </div>
  );
}
