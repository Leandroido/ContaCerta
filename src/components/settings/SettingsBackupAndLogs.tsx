import { lazy, Suspense } from 'react';
import { SettingsBackupSection } from '@/src/components/SettingsBackupSection';
import { SettingsErrorLogsSection } from '@/src/components/SettingsErrorLogsSection';
import type { useSettingsManager } from '@/src/hooks/useSettingsManager';

const BackupImportModal = lazy(() =>
  import('@/src/components/BackupImportModal').then((m) => ({ default: m.BackupImportModal }))
);

interface SettingsBackupAndLogsProps {
  settings: ReturnType<typeof useSettingsManager>;
  hasActiveWorkspace: boolean;
  customersCount: number;
  productsCount: number;
  ingredientsCount: number;
  salesCount: number;
  saleItemsCount: number;
  paymentsCount: number;
  hasLargeHistory: boolean;
  syncingHistory: boolean;
  hasTruncatedHistory?: boolean;
  loadingOlderHistory?: boolean;
  canImportBackup: boolean;
  onRefreshHistory: () => Promise<void>;
  onLoadOlderHistory?: () => Promise<void>;
}

/**
 * Agrupa seção de backup, diagnóstico de erros e modal de importação nas Configurações.
 */
export function SettingsBackupAndLogs({
  settings,
  hasActiveWorkspace,
  customersCount,
  productsCount,
  ingredientsCount,
  salesCount,
  saleItemsCount,
  paymentsCount,
  hasLargeHistory,
  syncingHistory,
  hasTruncatedHistory,
  loadingOlderHistory,
  canImportBackup,
  onRefreshHistory,
  onLoadOlderHistory,
}: SettingsBackupAndLogsProps) {
  return (
    <>
      {hasActiveWorkspace && (
        <SettingsBackupSection
          customersCount={customersCount}
          productsCount={productsCount}
          ingredientsCount={ingredientsCount}
          salesCount={salesCount}
          saleItemsCount={saleItemsCount}
          paymentsCount={paymentsCount}
          hasLargeHistory={hasLargeHistory}
          syncingHistory={syncingHistory}
          hasTruncatedHistory={hasTruncatedHistory}
          loadingOlderHistory={loadingOlderHistory}
          canImportBackup={canImportBackup}
          backupFeedback={settings.backupFeedback}
          setBackupFeedback={settings.setBackupFeedback}
          onRefreshHistory={onRefreshHistory}
          onLoadOlderHistory={onLoadOlderHistory}
          onExportCsv={settings.handleExportDatabaseCsv}
          onExportJson={settings.handleExportDatabaseJson}
          onExportSql={settings.handleExportDatabaseSql}
          onOpenImportModal={() => {
            settings.setBackupFeedback(null);
            settings.setImportSummaryResult(null);
            settings.setBackupParseError(null);
            settings.setBackupImportModalOpen(true);
          }}
        />
      )}

      <SettingsErrorLogsSection
        hasActiveWorkspace={hasActiveWorkspace}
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

      {settings.backupImportModalOpen && (
        <Suspense fallback={null}>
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
        </Suspense>
      )}
    </>
  );
}
