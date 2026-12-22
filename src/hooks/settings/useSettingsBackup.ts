import React, { useState } from 'react';
import { triggerBlobDownload } from '@/src/services/reportExportService';
import type { UseSettingsBackupOptions } from '@/src/types/settingsMaintenance';
import type { ParsedWorkspaceBackup } from '@/src/utils/databaseRestore';
import { getTodayISODate } from '@/src/utils/ledger';

/**
 * Gerencia exportação (CSV/JSON/SQL) e importação assistida de backups da empresa ativa.
 */
export function useSettingsBackup(options: UseSettingsBackupOptions) {
  const { activeWorkspace, onLoadIngredientPriceHistory, onImportWorkspaceBackup } = options;
  const [backupFeedback, setBackupFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [backupImportModalOpen, setBackupImportModalOpen] = useState(false);
  const [backupImportFile, setBackupImportFile] = useState<File | null>(null);
  const [parsedBackup, setParsedBackup] = useState<ParsedWorkspaceBackup | null>(null);
  const [backupParseError, setBackupParseError] = useState<string | null>(null);
  const [importMode, setImportMode] = useState<'skip_existing' | 'update_existing'>('skip_existing');
  const [importingBackup, setImportingBackup] = useState(false);
  const [importSummaryResult, setImportSummaryResult] = useState<{
    importedCount: number; updatedCount: number; skippedCount: number;
  } | null>(null);
  const [showImportWarnings, setShowImportWarnings] = useState(false);

  async function ensurePriceHistoryLoaded() {
    if (!onLoadIngredientPriceHistory) return;
    try { await onLoadIngredientPriceHistory(); } catch { /* Prossegue com os dados atuais se a busca falhar */ }
  }

  async function handleExportDatabaseCsv() {
    setBackupFeedback(null);
    await ensurePriceHistoryLoaded();
    const { buildWorkspaceCsvBackup, buildWorkspaceSlug } = await import('@/src/utils/databaseBackup');
    const csv = buildWorkspaceCsvBackup({ ...options, workspace: activeWorkspace });
    const filename = `backup-${buildWorkspaceSlug(activeWorkspace?.name)}-${getTodayISODate()}.csv`;
    triggerBlobDownload(new Blob([csv], { type: 'text/csv;charset=utf-8;' }), filename);
    setBackupFeedback({ type: 'success', text: 'Backup CSV gerado com sucesso.' });
  }

  async function handleExportDatabaseJson() {
    setBackupFeedback(null);
    await ensurePriceHistoryLoaded();
    const { buildWorkspaceJsonBackup, buildWorkspaceSlug } = await import('@/src/utils/databaseBackup');
    const json = buildWorkspaceJsonBackup({ ...options, workspace: activeWorkspace });
    const filename = `backup-${buildWorkspaceSlug(activeWorkspace?.name)}-${getTodayISODate()}.json`;
    triggerBlobDownload(new Blob([json], { type: 'application/json;charset=utf-8;' }), filename);
    setBackupFeedback({ type: 'success', text: 'Backup JSON gerado com sucesso.' });
  }

  async function handleExportDatabaseSql() {
    setBackupFeedback(null);
    await ensurePriceHistoryLoaded();
    const { buildWorkspaceSlug, buildWorkspaceSqlBackup } = await import('@/src/utils/databaseBackup');
    const sql = buildWorkspaceSqlBackup({ ...options, workspace: activeWorkspace });
    const filename = `backup-${buildWorkspaceSlug(activeWorkspace?.name)}-${getTodayISODate()}.sql`;
    triggerBlobDownload(new Blob([sql], { type: 'application/sql;charset=utf-8;' }), filename);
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
      const { parseWorkspaceBackup } = await import('@/src/utils/databaseRestore');
      const parsed = parseWorkspaceBackup(await file.text(), file.name);
      if (parsed.summary.totalEntities === 0) throw new Error('Nenhum registro válido encontrado no arquivo de backup.');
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

  return {
    backupFeedback, setBackupFeedback, backupImportModalOpen, setBackupImportModalOpen,
    backupImportFile, setBackupImportFile, parsedBackup, setParsedBackup,
    backupParseError, setBackupParseError, importMode, setImportMode,
    importingBackup, importSummaryResult, setImportSummaryResult,
    showImportWarnings, setShowImportWarnings,
    handleExportDatabaseCsv, handleExportDatabaseJson, handleExportDatabaseSql,
    handleBackupFileSelect, handleConfirmImportBackup,
  };
}
