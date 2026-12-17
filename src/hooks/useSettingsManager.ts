import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { usePersistOnHide } from '@/src/hooks/usePersistOnHide';
import {
  clearLocalErrorLogs,
  formatErrorLogReport,
  getAppBuildId,
  mergeErrorLogs,
  readLocalErrorLogs,
  subscribeLocalErrorLogs,
} from '@/src/services/errorLogService';
import { resizeLogoFileToDataUrl } from '@/src/services/logoService';
import { triggerBlobDownload } from '@/src/services/reportExportService';
import { buildWorkspaceCsvBackup, buildWorkspaceSlug, buildWorkspaceSqlBackup } from '@/src/utils/databaseBackup';
import { parseWorkspaceCsvBackup, type ParsedWorkspaceBackup } from '@/src/utils/databaseRestore';
import {
  canEditWorkspaceData,
  getTodayISODate,
  MEASURE_UNITS,
  mergeUnitOptions,
  normalizeCustomUnitCode,
  normalizePaymentMethodCode,
  parsePositiveQuantity,
  wouldCreateUnitConversionCycle,
} from '@/src/utils/ledger';
import type {
  AppErrorLogEntry,
  AppErrorSource,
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

  const [backupFeedback, setBackupFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [localErrorLogs, setLocalErrorLogs] = useState<AppErrorLogEntry[]>(() => readLocalErrorLogs());
  const [errorSearch, setErrorSearch] = useState('');
  const [errorSourceFilter, setErrorSourceFilter] = useState<'all' | AppErrorSource>('all');
  const [expandedErrorIds, setExpandedErrorIds] = useState<Record<string, boolean>>({});
  const [copiedErrorLog, setCopiedErrorLog] = useState(false);
  const [clearingErrorLogs, setClearingErrorLogs] = useState(false);
  const [errorLogFeedback, setErrorLogFeedback] = useState<string | null>(null);

  const [catalogTab, setCatalogTab] = useState<'categories' | 'units' | 'paymentMethods'>('categories');
  const [catalogFeedback, setCatalogFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [initializingCatalogs, setInitializingCatalogs] = useState(false);

  const [newCategoryName, setNewCategoryName] = useState('');
  const [savingCategory, setSavingCategory] = useState(false);
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  const [editCategoryName, setEditCategoryName] = useState('');
  const [confirmDeleteCategoryId, setConfirmDeleteCategoryId] = useState<string | null>(null);

  const [newUnitCode, setNewUnitCode] = useState('');
  const [newUnitLabel, setNewUnitLabel] = useState('');
  const [newUnitConvQty, setNewUnitConvQty] = useState('');
  const [newUnitConvBase, setNewUnitConvBase] = useState('');
  const [savingUnit, setSavingUnit] = useState(false);
  const [editingUnitId, setEditingUnitId] = useState<string | null>(null);
  const [editUnitCode, setEditUnitCode] = useState('');
  const [editUnitLabel, setEditUnitLabel] = useState('');
  const [editUnitConvQty, setEditUnitConvQty] = useState('');
  const [editUnitConvBase, setEditUnitConvBase] = useState('');
  const [confirmDeleteUnitId, setConfirmDeleteUnitId] = useState<string | null>(null);

  const [backupImportModalOpen, setBackupImportModalOpen] = useState(false);
  const [backupImportFile, setBackupImportFile] = useState<File | null>(null);
  const [parsedBackup, setParsedBackup] = useState<ParsedWorkspaceBackup | null>(null);
  const [backupParseError, setBackupParseError] = useState<string | null>(null);
  const [importMode, setImportMode] = useState<'skip_existing' | 'update_existing'>('skip_existing');
  const [importingBackup, setImportingBackup] = useState(false);
  const [importSummaryResult, setImportSummaryResult] = useState<{
    importedCount: number;
    updatedCount: number;
    skippedCount: number;
  } | null>(null);
  const [showImportWarnings, setShowImportWarnings] = useState(false);

  const [newPmLabel, setNewPmLabel] = useState('');
  const [newPmCode, setNewPmCode] = useState('');
  const [newPmActive, setNewPmActive] = useState(true);
  const [savingPm, setSavingPm] = useState(false);
  const [editingPmId, setEditingPmId] = useState<string | null>(null);
  const [editPmLabel, setEditPmLabel] = useState('');
  const [editPmCode, setEditPmCode] = useState('');
  const [editPmActive, setEditPmActive] = useState(true);
  const [confirmDeletePmId, setConfirmDeletePmId] = useState<string | null>(null);

  useEffect(() => {
    setLocalErrorLogs(readLocalErrorLogs());
    return subscribeLocalErrorLogs(() => {
      setLocalErrorLogs(readLocalErrorLogs());
    });
  }, []);

  useEffect(() => {
    setCompanyName(activeWorkspace?.name ?? '');
    setCompanyPixKey(activeWorkspace?.pixKey ?? '');
    setNameFeedback(null);
  }, [activeWorkspace?.id, activeWorkspace?.name, activeWorkspace?.pixKey]);

  const persistedSettingsState = useMemo(
    () => ({
      newCompanyName,
      newCompanyPixKey,
      companyName,
      companyPixKey,
      catalogTab,
      newCategoryName,
      editingCategoryId,
      editCategoryName,
      newUnitCode,
      newUnitLabel,
      newUnitConvQty,
      newUnitConvBase,
      editingUnitId,
      editUnitCode,
      editUnitLabel,
      editUnitConvQty,
      editUnitConvBase,
      newPmLabel,
      newPmCode,
      newPmActive,
      editingPmId,
      editPmLabel,
      editPmCode,
      editPmActive,
    }),
    [
      newCompanyName,
      newCompanyPixKey,
      companyName,
      companyPixKey,
      catalogTab,
      newCategoryName,
      editingCategoryId,
      editCategoryName,
      newUnitCode,
      newUnitLabel,
      newUnitConvQty,
      newUnitConvBase,
      editingUnitId,
      editUnitCode,
      editUnitLabel,
      editUnitConvQty,
      editUnitConvBase,
      newPmLabel,
      newPmCode,
      newPmActive,
      editingPmId,
      editPmLabel,
      editPmCode,
      editPmActive,
    ]
  );

  const restoreSettingsState = useCallback((saved: typeof persistedSettingsState) => {
    if (!saved || typeof saved !== 'object') return;
    if (typeof saved.newCompanyName === 'string') setNewCompanyName(saved.newCompanyName);
    if (typeof saved.newCompanyPixKey === 'string') setNewCompanyPixKey(saved.newCompanyPixKey);
    if (typeof saved.companyName === 'string') setCompanyName(saved.companyName);
    if (typeof saved.companyPixKey === 'string') setCompanyPixKey(saved.companyPixKey);
    if (saved.catalogTab === 'categories' || saved.catalogTab === 'units' || saved.catalogTab === 'paymentMethods') {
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
  }, []);

  usePersistOnHide('contacerta:form:settings', persistedSettingsState, restoreSettingsState);

  const allConversionUnitOptions = useMemo(
    () => mergeUnitOptions(MEASURE_UNITS, customUnits),
    [customUnits]
  );

  const createConversionOptions = useMemo(() => {
    const targetCode = normalizeCustomUnitCode(newUnitCode);
    return allConversionUnitOptions.filter((opt) => {
      const candidate = opt.value.trim().toLowerCase();
      if (!targetCode) return true;
      if (candidate === targetCode) return false;
      return !wouldCreateUnitConversionCycle(targetCode, candidate, customUnits);
    });
  }, [allConversionUnitOptions, newUnitCode, customUnits]);

  const editConversionOptions = useMemo(() => {
    if (!editingUnitId) return [];
    const targetCode = normalizeCustomUnitCode(editUnitCode);
    const otherUnits = customUnits.filter((u) => u.id !== editingUnitId);
    return allConversionUnitOptions.filter((opt) => {
      const candidate = opt.value.trim().toLowerCase();
      if (targetCode && candidate === targetCode) return false;
      if (!targetCode) return true;
      return !wouldCreateUnitConversionCycle(targetCode, candidate, otherUnits);
    });
  }, [allConversionUnitOptions, editingUnitId, editUnitCode, customUnits]);

  const mergedErrorLogs = useMemo(() => {
    const visibleCloudLogs = canManageCloudLogs ? cloudErrorLogs : [];
    return mergeErrorLogs(visibleCloudLogs, localErrorLogs, activeWorkspace?.id ?? null);
  }, [canManageCloudLogs, cloudErrorLogs, localErrorLogs, activeWorkspace?.id]);

  const filteredErrorLogs = useMemo(() => {
    const term = errorSearch.trim().toLowerCase();
    return mergedErrorLogs.filter((entry) => {
      if (errorSourceFilter !== 'all' && entry.source !== errorSourceFilter) {
        return false;
      }
      if (!term) return true;
      const haystack = `${entry.message} ${entry.path} ${entry.operation} ${entry.userEmail} ${entry.details}`.toLowerCase();
      return haystack.includes(term);
    });
  }, [mergedErrorLogs, errorSearch, errorSourceFilter]);

  const currentBuildId = getAppBuildId();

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

  async function handleExportDatabaseCsv() {
    setBackupFeedback(null);
    if (onLoadIngredientPriceHistory) {
      try {
        await onLoadIngredientPriceHistory();
      } catch {
        // Prossegue com os dados atuais se a busca falhar
      }
    }
    const csv = buildWorkspaceCsvBackup({
      workspace: activeWorkspace,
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
    });
    const slug = buildWorkspaceSlug(activeWorkspace?.name);
    const today = getTodayISODate();
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    triggerBlobDownload(blob, `backup-${slug}-${today}.csv`);
    setBackupFeedback({ type: 'success', text: 'Backup CSV gerado com sucesso.' });
  }

  async function handleExportDatabaseSql() {
    setBackupFeedback(null);
    const sql = buildWorkspaceSqlBackup({
      workspace: activeWorkspace,
      products,
      customers,
      sales,
      saleItems,
      payments,
    });
    const slug = buildWorkspaceSlug(activeWorkspace?.name);
    const today = getTodayISODate();
    const blob = new Blob([sql], { type: 'application/sql;charset=utf-8;' });
    triggerBlobDownload(blob, `backup-${slug}-${today}.sql`);
    setBackupFeedback({ type: 'success', text: 'Backup SQL gerado com sucesso.' });
  }

  async function handleBackupFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBackupImportFile(file);
    setBackupParseError(null);
    setImportSummaryResult(null);
    setShowImportWarnings(false);
    try {
      const text = await file.text();
      const parsed = parseWorkspaceCsvBackup(text);
      if (parsed.summary.totalEntities === 0) {
        throw new Error('Nenhum registro válido encontrado no arquivo CSV.');
      }
      setParsedBackup(parsed);
    } catch (err) {
      setParsedBackup(null);
      setBackupParseError(err instanceof Error ? err.message : 'Erro ao processar arquivo de backup.');
    }
  }

  async function handleConfirmImportBackup() {
    if (!parsedBackup || !onImportWorkspaceBackup || importingBackup) return;
    setImportingBackup(true);
    setBackupParseError(null);
    try {
      const result = await onImportWorkspaceBackup(parsedBackup, importMode);
      setImportSummaryResult(result);
      setBackupFeedback({
        type: 'success',
        text: `Backup importado com sucesso: ${result.importedCount} criados, ${result.updatedCount} atualizados, ${result.skippedCount} ignorados.`,
      });
    } catch (err) {
      setBackupParseError(err instanceof Error ? err.message : 'Erro durante a importação do backup.');
    } finally {
      setImportingBackup(false);
    }
  }

  async function handleCopyErrorLogs() {
    setErrorLogFeedback(null);
    const report = formatErrorLogReport(filteredErrorLogs, activeWorkspace?.name);
    try {
      await navigator.clipboard.writeText(report);
      setCopiedErrorLog(true);
      setTimeout(() => setCopiedErrorLog(false), 2500);
    } catch {
      setErrorLogFeedback('Seu navegador bloqueou a cópia automática. Selecione e copie manualmente.');
    }
  }

  async function handleClearErrorLogs() {
    setErrorLogFeedback(null);
    setClearingErrorLogs(true);
    try {
      clearLocalErrorLogs();
      if (canManageCloudLogs && activeWorkspace && onClearCloudErrorLogs) {
        await onClearCloudErrorLogs();
      }
      setExpandedErrorIds({});
      setErrorLogFeedback('Histórico de erros limpo.');
    } catch (err) {
      setErrorLogFeedback(err instanceof Error ? err.message : 'Não foi possível limpar o histórico de erros.');
    } finally {
      setClearingErrorLogs(false);
    }
  }

  async function handleImportDefaultCatalogs() {
    if (!onInitializeDefaultCatalogs) return;
    setCatalogFeedback(null);
    setInitializingCatalogs(true);
    try {
      const res = (await onInitializeDefaultCatalogs()) as
        | { addedCategories?: number; addedUnits?: number; addedPaymentMethods?: number }
        | undefined;
      const addedTotal =
        (res?.addedCategories ?? 0) + (res?.addedUnits ?? 0) + (res?.addedPaymentMethods ?? 0);
      setCatalogFeedback({
        type: 'success',
        text:
          addedTotal > 0
            ? `Importado para o banco: ${res?.addedCategories ?? 0} categoria(s), ${res?.addedUnits ?? 0} unidade(s) e ${res?.addedPaymentMethods ?? 0} forma(s) de pagamento.`
            : 'Todos os cadastros padrão (categorias, unidades básicas e formas de pagamento) já estavam salvos no banco.',
      });
    } catch (err) {
      setCatalogFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Não foi possível importar os cadastros padrão.',
      });
    } finally {
      setInitializingCatalogs(false);
    }
  }

  async function handleCreateCategorySubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!onCreateCategory) return;
    setCatalogFeedback(null);
    setSavingCategory(true);
    try {
      const created = await onCreateCategory({ name: newCategoryName });
      setNewCategoryName('');
      setCatalogFeedback({ type: 'success', text: `Categoria "${created.name}" salva no banco.` });
    } catch (err) {
      setCatalogFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Erro ao salvar categoria.',
      });
    } finally {
      setSavingCategory(false);
    }
  }

  async function handleSaveCategoryEdit(categoryId: string) {
    if (!onUpdateCategory) return;
    setCatalogFeedback(null);
    setSavingCategory(true);
    try {
      await onUpdateCategory(categoryId, { name: editCategoryName });
      setEditingCategoryId(null);
      setCatalogFeedback({ type: 'success', text: 'Categoria atualizada no banco e nos produtos vinculados.' });
    } catch (err) {
      setCatalogFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Erro ao atualizar categoria.',
      });
    } finally {
      setSavingCategory(false);
    }
  }

  async function handleDeleteCategoryConfirm(categoryId: string) {
    if (!onDeleteCategory) return;
    setCatalogFeedback(null);
    setSavingCategory(true);
    try {
      await onDeleteCategory(categoryId);
      setConfirmDeleteCategoryId(null);
      setCatalogFeedback({ type: 'success', text: 'Categoria excluída do banco de dados.' });
    } catch (err) {
      setConfirmDeleteCategoryId(null);
      setCatalogFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Erro ao excluir categoria.',
      });
    } finally {
      setSavingCategory(false);
    }
  }

  function buildValidatedConversionInput(
    code: string,
    label: string,
    qtyRaw: string,
    baseRaw: string
  ): CustomUnitInput {
    const qtyTrimmed = qtyRaw.trim();
    const baseTrimmed = normalizeCustomUnitCode(baseRaw);
    const hasQty = qtyTrimmed.length > 0;
    const hasBase = baseTrimmed.length > 0;

    if (hasQty || hasBase) {
      const parsedQty = parsePositiveQuantity(qtyTrimmed);
      if (!parsedQty) {
        throw new Error('Informe uma quantidade equivalente maior que zero (ex.: 12 ou 0,5).');
      }
      if (!hasBase) {
        throw new Error('Selecione a unidade de destino para a equivalência.');
      }
      return {
        code,
        label,
        conversionQuantity: parsedQty,
        conversionBaseUnit: baseTrimmed,
      };
    }

    return { code, label };
  }

  async function handleCreateUnitSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!onCreateCustomUnit) return;
    setCatalogFeedback(null);
    setSavingUnit(true);
    try {
      const input = buildValidatedConversionInput(newUnitCode, newUnitLabel, newUnitConvQty, newUnitConvBase);
      const created = await onCreateCustomUnit(input);
      setNewUnitCode('');
      setNewUnitLabel('');
      setNewUnitConvQty('');
      setNewUnitConvBase('');
      setCatalogFeedback({ type: 'success', text: `Unidade "${created.code}" cadastrada no banco.` });
    } catch (err) {
      setCatalogFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Erro ao cadastrar unidade.',
      });
    } finally {
      setSavingUnit(false);
    }
  }

  async function handleSaveUnitEdit(unitId: string) {
    if (!onUpdateCustomUnit) return;
    setCatalogFeedback(null);
    setSavingUnit(true);
    try {
      const input = buildValidatedConversionInput(editUnitCode, editUnitLabel, editUnitConvQty, editUnitConvBase);
      await onUpdateCustomUnit(unitId, input);
      setEditingUnitId(null);
      setCatalogFeedback({ type: 'success', text: 'Unidade atualizada no banco de dados.' });
    } catch (err) {
      setCatalogFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Erro ao atualizar unidade.',
      });
    } finally {
      setSavingUnit(false);
    }
  }

  async function handleDeleteUnitConfirm(unitId: string) {
    if (!onDeleteCustomUnit) return;
    setCatalogFeedback(null);
    setSavingUnit(true);
    try {
      await onDeleteCustomUnit(unitId);
      setConfirmDeleteUnitId(null);
      setCatalogFeedback({ type: 'success', text: 'Unidade excluída do banco de dados.' });
    } catch (err) {
      setConfirmDeleteUnitId(null);
      setCatalogFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Erro ao excluir unidade.',
      });
    } finally {
      setSavingUnit(false);
    }
  }

  async function handleCreatePmSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!onCreatePaymentMethod) return;
    setCatalogFeedback(null);
    setSavingPm(true);
    try {
      const created = await onCreatePaymentMethod({
        label: newPmLabel,
        code: newPmCode || normalizePaymentMethodCode(newPmLabel),
        active: newPmActive,
      });
      setNewPmLabel('');
      setNewPmCode('');
      setNewPmActive(true);
      setCatalogFeedback({ type: 'success', text: `Forma de pagamento "${created.label}" salva no banco.` });
    } catch (err) {
      setCatalogFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Erro ao cadastrar forma de pagamento.',
      });
    } finally {
      setSavingPm(false);
    }
  }

  async function handleSavePmEdit(methodId: string) {
    if (!onUpdatePaymentMethod) return;
    setCatalogFeedback(null);
    setSavingPm(true);
    try {
      await onUpdatePaymentMethod(methodId, {
        label: editPmLabel,
        code: editPmCode,
        active: editPmActive,
      });
      setEditingPmId(null);
      setCatalogFeedback({ type: 'success', text: 'Forma de pagamento atualizada.' });
    } catch (err) {
      setCatalogFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Erro ao atualizar forma de pagamento.',
      });
    } finally {
      setSavingPm(false);
    }
  }

  async function handleDeletePmConfirm(methodId: string) {
    if (!onDeletePaymentMethod) return;
    setCatalogFeedback(null);
    setSavingPm(true);
    try {
      await onDeletePaymentMethod(methodId);
      setConfirmDeletePmId(null);
      setCatalogFeedback({ type: 'success', text: 'Forma de pagamento excluída do banco.' });
    } catch (err) {
      setConfirmDeletePmId(null);
      setCatalogFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Erro ao excluir forma de pagamento.',
      });
    } finally {
      setSavingPm(false);
    }
  }

  return {
    isAdmin,
    canEditCatalogs,
    canManageCloudLogs,
    currentBuildId,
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
    backupFeedback,
    setBackupFeedback,
    mergedErrorLogs,
    filteredErrorLogs,
    errorSearch,
    setErrorSearch,
    errorSourceFilter,
    setErrorSourceFilter,
    expandedErrorIds,
    setExpandedErrorIds,
    copiedErrorLog,
    clearingErrorLogs,
    errorLogFeedback,
    catalogTab,
    setCatalogTab,
    catalogFeedback,
    setCatalogFeedback,
    initializingCatalogs,
    newCategoryName,
    setNewCategoryName,
    savingCategory,
    editingCategoryId,
    setEditingCategoryId,
    editCategoryName,
    setEditCategoryName,
    confirmDeleteCategoryId,
    setConfirmDeleteCategoryId,
    newUnitCode,
    setNewUnitCode,
    newUnitLabel,
    setNewUnitLabel,
    newUnitConvQty,
    setNewUnitConvQty,
    newUnitConvBase,
    setNewUnitConvBase,
    createConversionOptions,
    editConversionOptions,
    savingUnit,
    editingUnitId,
    setEditingUnitId,
    editUnitCode,
    setEditUnitCode,
    editUnitLabel,
    setEditUnitLabel,
    editUnitConvQty,
    setEditUnitConvQty,
    editUnitConvBase,
    setEditUnitConvBase,
    confirmDeleteUnitId,
    setConfirmDeleteUnitId,
    backupImportModalOpen,
    setBackupImportModalOpen,
    backupImportFile,
    setBackupImportFile,
    parsedBackup,
    setParsedBackup,
    backupParseError,
    setBackupParseError,
    importMode,
    setImportMode,
    importingBackup,
    importSummaryResult,
    setImportSummaryResult,
    showImportWarnings,
    setShowImportWarnings,
    newPmLabel,
    setNewPmLabel,
    newPmCode,
    setNewPmCode,
    newPmActive,
    setNewPmActive,
    savingPm,
    editingPmId,
    setEditingPmId,
    editPmLabel,
    setEditPmLabel,
    editPmCode,
    setEditPmCode,
    editPmActive,
    setEditPmActive,
    confirmDeletePmId,
    setConfirmDeletePmId,
    handleCreateCompany,
    handleDeleteCompany,
    handleSaveName,
    handleLogoFileChange,
    handleRemoveLogo,
    handleExportDatabaseCsv,
    handleExportDatabaseSql,
    handleBackupFileSelect,
    handleConfirmImportBackup,
    handleCopyErrorLogs,
    handleClearErrorLogs,
    handleImportDefaultCatalogs,
    handleCreateCategorySubmit,
    handleSaveCategoryEdit,
    handleDeleteCategoryConfirm,
    handleCreateUnitSubmit,
    handleSaveUnitEdit,
    handleDeleteUnitConfirm,
    handleCreatePmSubmit,
    handleSavePmEdit,
    handleDeletePmConfirm,
  };
}
