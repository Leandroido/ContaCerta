import { useSettingsCatalogs } from '@/src/hooks/useSettingsCatalogs';
import { useSettingsMaintenance } from '@/src/hooks/useSettingsMaintenance';
import { useSettingsPersistence } from '@/src/hooks/settings/useSettingsPersistence';
import { useSettingsWorkspaces } from '@/src/hooks/settings/useSettingsWorkspaces';
import type { UseSettingsManagerOptions } from '@/src/types/settingsManager';
import { canEditWorkspaceData } from '@/src/utils/ledger';

/**
 * Orquestra estado e ações da página de Configurações (empresas, cadastros auxiliares, backup e logs).
 */
export function useSettingsManager({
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
}: UseSettingsManagerOptions) {
  const isAdmin = activeRole === 'admin';
  const canEditCatalogs = canEditWorkspaceData(activeRole);
  const canManageCloudLogs = isAdmin || isMaster;

  const workspaces = useSettingsWorkspaces({
    activeWorkspace,
    onCreateWorkspace,
    onDeleteWorkspace,
    onUpdateWorkspaceDetails,
    onUpdateWorkspaceLogo,
  });

  const catalogs = useSettingsCatalogs({
    customUnits,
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
  });

  const maintenance = useSettingsMaintenance({
    activeWorkspace,
    canManageCloudLogs,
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
    onClearCloudErrorLogs,
    onLoadIngredientPriceHistory,
    onImportWorkspaceBackup,
  });

  useSettingsPersistence({
    newCompanyName: workspaces.newCompanyName,
    setNewCompanyName: workspaces.setNewCompanyName,
    newCompanyPixKey: workspaces.newCompanyPixKey,
    setNewCompanyPixKey: workspaces.setNewCompanyPixKey,
    companyName: workspaces.companyName,
    setCompanyName: workspaces.setCompanyName,
    companyPixKey: workspaces.companyPixKey,
    setCompanyPixKey: workspaces.setCompanyPixKey,
    catalogs,
  });

  return {
    isAdmin,
    canEditCatalogs,
    canManageCloudLogs,
    ...workspaces,
    ...catalogs,
    ...maintenance,
  };
}
