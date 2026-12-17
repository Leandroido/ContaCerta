import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { usePersistOnHide } from '@/src/hooks/usePersistOnHide';
import { useSettingsCatalogs } from '@/src/hooks/useSettingsCatalogs';
import { useSettingsMaintenance } from '@/src/hooks/useSettingsMaintenance';
import { resizeLogoFileToDataUrl } from '@/src/services/logoService';
import type { ParsedWorkspaceBackup } from '@/src/utils/databaseRestore';
import { canEditWorkspaceData } from '@/src/utils/ledger';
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
  Workspace,
  WorkspacePaymentMethod,
  WorkspacePaymentMethodInput,
  WorkspaceRole,
} from '@/src/types/ledger';

interface UseSettingsManagerOptions {
  isMaster: boolean;
  activeWorkspace: Workspace | null;
  activeRole: WorkspaceRole;
  products: Product[];
  categories: ProductCategory[];
  customUnits: CustomUnit[];
  paymentMethods: WorkspacePaymentMethod[];
  ingredients: Ingredient[];
  ingredientPriceHistory: IngredientPriceHistoryEntry[];
  recipeItems: RecipeItem[];
  kitItems: KitItem[];
  customers: Customer[];
  sales: Sale[];
  saleItems: SaleItem[];
  payments: Payment[];
  cloudErrorLogs: AppErrorLogEntry[];
  onUpdateWorkspaceLogo: (dataUrl: string | null) => Promise<void>;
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
  onCreateWorkspace: (name: string, pixKey?: string) => Promise<string>;
  onDeleteWorkspace: (workspaceId: string) => Promise<void>;
  onUpdateWorkspaceDetails: (name: string, pixKey: string) => Promise<void>;
  onClearCloudErrorLogs?: () => Promise<void>;
  onLoadIngredientPriceHistory?: (ingredientId?: string) => Promise<void>;
  onImportWorkspaceBackup?: (
    backup: ParsedWorkspaceBackup,
    mode: 'skip_existing' | 'update_existing'
  ) => Promise<{ importedCount: number; updatedCount: number; skippedCount: number }>;
}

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

  const [newCompanyName, setNewCompanyName] = useState('');
  const [newCompanyPixKey, setNewCompanyPixKey] = useState('');
  const [creatingCompany, setCreatingCompany] = useState(false);
  const [createCompanyError, setCreateCompanyError] = useState<string | null>(null);
  const [createCompanySuccess, setCreateCompanySuccess] = useState<string | null>(null);

  const [confirmDeleteWorkspaceId, setConfirmDeleteWorkspaceId] = useState<string | null>(null);
  const [deletingWorkspaceId, setDeletingWorkspaceId] = useState<string | null>(null);
  const [deleteCompanyError, setDeleteCompanyError] = useState<string | null>(null);
  const [deleteCompanySuccess, setDeleteCompanySuccess] = useState<string | null>(null);

  const [companyName, setCompanyName] = useState(activeWorkspace?.name ?? '');
  const [companyPixKey, setCompanyPixKey] = useState(activeWorkspace?.pixKey ?? '');
  const [savingName, setSavingName] = useState(false);
  const [nameFeedback, setNameFeedback] = useState<string | null>(null);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [logoSuccess, setLogoSuccess] = useState<string | null>(null);
  const logoInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setCompanyName(activeWorkspace?.name ?? '');
    setCompanyPixKey(activeWorkspace?.pixKey ?? '');
    setNameFeedback(null);
  }, [activeWorkspace?.id, activeWorkspace?.name, activeWorkspace?.pixKey]);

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

  const persistedSettingsState = useMemo(
    () => ({
      newCompanyName,
      newCompanyPixKey,
      companyName,
      companyPixKey,
      catalogTab: catalogs.catalogTab,
      newCategoryName: catalogs.newCategoryName,
      editingCategoryId: catalogs.editingCategoryId,
      editCategoryName: catalogs.editCategoryName,
      newUnitCode: catalogs.newUnitCode,
      newUnitLabel: catalogs.newUnitLabel,
      newUnitConvQty: catalogs.newUnitConvQty,
      newUnitConvBase: catalogs.newUnitConvBase,
      editingUnitId: catalogs.editingUnitId,
      editUnitCode: catalogs.editUnitCode,
      editUnitLabel: catalogs.editUnitLabel,
      editUnitConvQty: catalogs.editUnitConvQty,
      editUnitConvBase: catalogs.editUnitConvBase,
      newPmLabel: catalogs.newPmLabel,
      newPmCode: catalogs.newPmCode,
      newPmActive: catalogs.newPmActive,
      editingPmId: catalogs.editingPmId,
      editPmLabel: catalogs.editPmLabel,
      editPmCode: catalogs.editPmCode,
      editPmActive: catalogs.editPmActive,
    }),
    [
      newCompanyName,
      newCompanyPixKey,
      companyName,
      companyPixKey,
      catalogs.catalogTab,
      catalogs.newCategoryName,
      catalogs.editingCategoryId,
      catalogs.editCategoryName,
      catalogs.newUnitCode,
      catalogs.newUnitLabel,
      catalogs.newUnitConvQty,
      catalogs.newUnitConvBase,
      catalogs.editingUnitId,
      catalogs.editUnitCode,
      catalogs.editUnitLabel,
      catalogs.editUnitConvQty,
      catalogs.editUnitConvBase,
      catalogs.newPmLabel,
      catalogs.newPmCode,
      catalogs.newPmActive,
      catalogs.editingPmId,
      catalogs.editPmLabel,
      catalogs.editPmCode,
      catalogs.editPmActive,
    ]
  );

  const {
    setCatalogTab,
    setNewCategoryName,
    setEditingCategoryId,
    setEditCategoryName,
    setNewUnitCode,
    setNewUnitLabel,
    setNewUnitConvQty,
    setNewUnitConvBase,
    setEditingUnitId,
    setEditUnitCode,
    setEditUnitLabel,
    setEditUnitConvQty,
    setEditUnitConvBase,
    setNewPmLabel,
    setNewPmCode,
    setNewPmActive,
    setEditingPmId,
    setEditPmLabel,
    setEditPmCode,
    setEditPmActive,
  } = catalogs;

  const restoreSettingsState = useCallback(
    (saved: typeof persistedSettingsState) => {
      if (!saved || typeof saved !== 'object') return;
      if (typeof saved.newCompanyName === 'string') setNewCompanyName(saved.newCompanyName);
      if (typeof saved.newCompanyPixKey === 'string') setNewCompanyPixKey(saved.newCompanyPixKey);
      if (typeof saved.companyName === 'string') setCompanyName(saved.companyName);
      if (typeof saved.companyPixKey === 'string') setCompanyPixKey(saved.companyPixKey);
      if (
        saved.catalogTab === 'categories' ||
        saved.catalogTab === 'units' ||
        saved.catalogTab === 'paymentMethods'
      ) {
        setCatalogTab(saved.catalogTab);
      }
      if (typeof saved.newCategoryName === 'string') setNewCategoryName(saved.newCategoryName);
      if (saved.editingCategoryId !== undefined) setEditingCategoryId(saved.editingCategoryId);
      if (typeof saved.editCategoryName === 'string') setEditCategoryName(saved.editCategoryName);
      if (typeof saved.newUnitCode === 'string') setNewUnitCode(saved.newUnitCode);
      if (typeof saved.newUnitLabel === 'string') setNewUnitLabel(saved.newUnitLabel);
      if (typeof saved.newUnitConvQty === 'string') setNewUnitConvQty(saved.newUnitConvQty);
      if (typeof saved.newUnitConvBase === 'string') setNewUnitConvBase(saved.newUnitConvBase);
      if (saved.editingUnitId !== undefined) setEditingUnitId(saved.editingUnitId);
      if (typeof saved.editUnitCode === 'string') setEditUnitCode(saved.editUnitCode);
      if (typeof saved.editUnitLabel === 'string') setEditUnitLabel(saved.editUnitLabel);
      if (typeof saved.editUnitConvQty === 'string') setEditUnitConvQty(saved.editUnitConvQty);
      if (typeof saved.editUnitConvBase === 'string') setEditUnitConvBase(saved.editUnitConvBase);
      if (typeof saved.newPmLabel === 'string') setNewPmLabel(saved.newPmLabel);
      if (typeof saved.newPmCode === 'string') setNewPmCode(saved.newPmCode);
      if (typeof saved.newPmActive === 'boolean') setNewPmActive(saved.newPmActive);
      if (saved.editingPmId !== undefined) setEditingPmId(saved.editingPmId);
      if (typeof saved.editPmLabel === 'string') setEditPmLabel(saved.editPmLabel);
      if (typeof saved.editPmCode === 'string') setEditPmCode(saved.editPmCode);
      if (typeof saved.editPmActive === 'boolean') setEditPmActive(saved.editPmActive);
    },
    [
      setCatalogTab,
      setNewCategoryName,
      setEditingCategoryId,
      setEditCategoryName,
      setNewUnitCode,
      setNewUnitLabel,
      setNewUnitConvQty,
      setNewUnitConvBase,
      setEditingUnitId,
      setEditUnitCode,
      setEditUnitLabel,
      setEditUnitConvQty,
      setEditUnitConvBase,
      setNewPmLabel,
      setNewPmCode,
      setNewPmActive,
      setEditingPmId,
      setEditPmLabel,
      setEditPmCode,
      setEditPmActive,
    ]
  );

  usePersistOnHide('contacerta:form:settings', persistedSettingsState, restoreSettingsState);

  async function handleCreateCompany(e: React.FormEvent) {
    e.preventDefault();
    setCreateCompanyError(null);
    setCreateCompanySuccess(null);
    setCreatingCompany(true);
    try {
      const createdName = newCompanyName.trim();
      await onCreateWorkspace(createdName, newCompanyPixKey);
      setNewCompanyName('');
      setNewCompanyPixKey('');
      setCreateCompanySuccess(`Empresa "${createdName}" criada e selecionada.`);
    } catch (err) {
      setCreateCompanyError(err instanceof Error ? err.message : 'Não foi possível criar a empresa.');
    } finally {
      setCreatingCompany(false);
    }
  }

  async function handleDeleteCompany(workspaceId: string, workspaceName: string) {
    setDeleteCompanyError(null);
    setDeleteCompanySuccess(null);
    setDeletingWorkspaceId(workspaceId);
    try {
      await onDeleteWorkspace(workspaceId);
      setConfirmDeleteWorkspaceId(null);
      setDeleteCompanySuccess(`Empresa "${workspaceName}" excluída permanentemente.`);
    } catch (err) {
      setDeleteCompanyError(err instanceof Error ? err.message : 'Não foi possível excluir a empresa.');
    } finally {
      setDeletingWorkspaceId(null);
    }
  }

  async function handleSaveName(e: React.FormEvent) {
    e.preventDefault();
    setNameFeedback(null);
    setSavingName(true);
    try {
      await onUpdateWorkspaceDetails(companyName, companyPixKey);
      setNameFeedback('Dados da empresa atualizados.');
    } catch (err) {
      setNameFeedback(err instanceof Error ? err.message : 'Erro ao atualizar dados da empresa.');
    } finally {
      setSavingName(false);
    }
  }

  async function handleLogoFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setLogoError(null);
    setLogoSuccess(null);
    try {
      const dataUrl = await resizeLogoFileToDataUrl(file);
      await onUpdateWorkspaceLogo(dataUrl);
      setLogoSuccess('Logo salvo na nuvem e sincronizado com a equipe.');
    } catch (err) {
      setLogoError(err instanceof Error ? err.message : 'Não foi possível carregar ou salvar a imagem.');
    }
  }

  async function handleRemoveLogo() {
    setLogoError(null);
    setLogoSuccess(null);
    try {
      await onUpdateWorkspaceLogo(null);
      setLogoSuccess('Logo removido da nuvem.');
    } catch (err) {
      setLogoError(err instanceof Error ? err.message : 'Não foi possível remover o logotipo.');
    }
  }

  return {
    isAdmin,
    canEditCatalogs,
    canManageCloudLogs,
    newCompanyName,
    setNewCompanyName,
    newCompanyPixKey,
    setNewCompanyPixKey,
    creatingCompany,
    createCompanyError,
    createCompanySuccess,
    confirmDeleteWorkspaceId,
    setConfirmDeleteWorkspaceId,
    deletingWorkspaceId,
    deleteCompanyError,
    setDeleteCompanyError,
    deleteCompanySuccess,
    companyName,
    setCompanyName,
    companyPixKey,
    setCompanyPixKey,
    savingName,
    nameFeedback,
    logoError,
    logoSuccess,
    logoInputRef,
    handleCreateCompany,
    handleDeleteCompany,
    handleSaveName,
    handleLogoFileChange,
    handleRemoveLogo,
    ...catalogs,
    ...maintenance,
  };
}
