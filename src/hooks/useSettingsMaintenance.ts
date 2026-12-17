import React, { useEffect, useMemo, useState } from 'react';
import {
  clearLocalErrorLogs,
  formatErrorLogReport,
  getAppBuildId,
  mergeErrorLogs,
  readLocalErrorLogs,
  subscribeLocalErrorLogs,
} from '@/src/services/errorLogService';
import { triggerBlobDownload } from '@/src/services/reportExportService';
import { buildWorkspaceCsvBackup, buildWorkspaceSlug, buildWorkspaceSqlBackup } from '@/src/utils/databaseBackup';
import { parseWorkspaceCsvBackup, type ParsedWorkspaceBackup } from '@/src/utils/databaseRestore';
import { getTodayISODate } from '@/src/utils/ledger';
import type {
  AppErrorLogEntry,
  AppErrorSource,
  Customer,
  CustomUnit,
  Ingredient,
  IngredientPriceHistoryEntry,
  KitItem,
  Payment,
  Product,
  ProductCategory,
  RecipeItem,
  Sale,
  SaleItem,
  Workspace,
  WorkspacePaymentMethod,
} from '@/src/types/ledger';

interface UseSettingsMaintenanceOptions {
  activeWorkspace: Workspace | null;
  canManageCloudLogs: boolean;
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
  onClearCloudErrorLogs?: () => Promise<void>;
  onLoadIngredientPriceHistory?: (ingredientId?: string) => Promise<void>;
  onImportWorkspaceBackup?: (
    backup: ParsedWorkspaceBackup,
    mode: 'skip_existing' | 'update_existing'
  ) => Promise<{ importedCount: number; updatedCount: number; skippedCount: number }>;
}

/**
 * Gerencia exportação/importação de backups (CSV/SQL) e visualização de logs de diagnóstico.
 */
export function useSettingsMaintenance({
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
}: UseSettingsMaintenanceOptions) {
  const [backupFeedback, setBackupFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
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

  const [localErrorLogs, setLocalErrorLogs] = useState<AppErrorLogEntry[]>(() => readLocalErrorLogs());
  const [errorSearch, setErrorSearch] = useState('');
  const [errorSourceFilter, setErrorSourceFilter] = useState<'all' | AppErrorSource>('all');
  const [expandedErrorIds, setExpandedErrorIds] = useState<Record<string, boolean>>({});
  const [copiedErrorLog, setCopiedErrorLog] = useState(false);
  const [clearingErrorLogs, setClearingErrorLogs] = useState(false);
  const [errorLogFeedback, setErrorLogFeedback] = useState<string | null>(null);

  useEffect(() => {
    setLocalErrorLogs(readLocalErrorLogs());
    return subscribeLocalErrorLogs(() => {
      setLocalErrorLogs(readLocalErrorLogs());
    });
  }, []);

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

  return {
    currentBuildId,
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
    handleExportDatabaseCsv,
    handleExportDatabaseSql,
    handleBackupFileSelect,
    handleConfirmImportBackup,
    handleCopyErrorLogs,
    handleClearErrorLogs,
  };
}
