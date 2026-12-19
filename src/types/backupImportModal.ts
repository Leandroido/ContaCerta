import type React from 'react';
import type { ParsedWorkspaceBackup } from '@/src/utils/databaseRestore';

/** Modo de tratamento de registros com ID já existente durante importação de backup. */
export type BackupConflictMode = 'skip_existing' | 'update_existing';

/** Contadores finais retornados após a conclusão da restauração do backup. */
export interface BackupImportSummaryResult {
  importedCount: number;
  updatedCount: number;
  skippedCount: number;
}

/** Propriedades do modal de importação de backup CSV da empresa. */
export interface BackupImportModalProps {
  open: boolean;
  onClose: () => void;
  backupImportFile: File | null;
  parsedBackup: ParsedWorkspaceBackup | null;
  backupParseError: string | null;
  importMode: BackupConflictMode;
  setImportMode: (mode: BackupConflictMode) => void;
  importingBackup: boolean;
  importSummaryResult: BackupImportSummaryResult | null;
  showImportWarnings: boolean;
  setShowImportWarnings: React.Dispatch<React.SetStateAction<boolean>>;
  onFileSelect: (e: React.ChangeEvent<HTMLInputElement>) => Promise<void>;
  onResetFile: () => void;
  onConfirmImport: () => Promise<void>;
}
