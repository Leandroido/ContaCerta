import React, { useEffect } from 'react';
import { FileUp, Upload, X } from 'lucide-react';
import { BackupImportPreviewForm } from '@/src/components/settings/backup/BackupImportPreviewForm';
import { BackupImportSuccessView } from '@/src/components/settings/backup/BackupImportSuccessView';
import type { BackupImportModalProps } from '@/src/types/backupImportModal';

/**
 * Modal de pré-visualização e restauração de backup (CSV, JSON ou SQL) da empresa.
 * Suporta fechamento via teclado (tecla Escape).
 */
export function BackupImportModal(props: BackupImportModalProps) {
  const { open, onClose, importingBackup, backupParseError, importSummaryResult, parsedBackup } = props;

  useEffect(() => {
    if (!open) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && !importingBackup) onClose();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, importingBackup, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/50">
      <div className="bg-white border border-slate-200 rounded-t-2xl sm:rounded-xl w-full max-w-xl p-5 sm:p-6 space-y-4 max-h-[92dvh] overflow-y-auto pb-safe">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Importar Backup de Empresa</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Selecione um arquivo de backup CSV, JSON ou SQL gerado pelo ContaCerta para restaurar produtos, clientes, vendas e históricos.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {backupParseError && (
          <div className="p-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg">
            {backupParseError}
          </div>
        )}

        {importSummaryResult ? (
          <BackupImportSuccessView summary={importSummaryResult} onClose={onClose} />
        ) : !parsedBackup ? (
          <div className="border-2 border-dashed border-slate-300 rounded-xl p-6 text-center space-y-3 bg-slate-50/50">
            <FileUp className="w-8 h-8 text-slate-400 mx-auto" />
            <div className="space-y-1">
              <p className="text-sm font-medium text-slate-900">Escolha o arquivo .csv, .json ou .sql do backup</p>
              <p className="text-xs text-slate-500">O arquivo será analisado localmente com segurança.</p>
            </div>
            <label className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer whitespace-nowrap">
              <Upload className="w-4 h-4 shrink-0" />
              <span>Selecionar Arquivo de Backup</span>
              <input type="file" accept=".csv,.json,.sql,text/csv,application/json,application/sql,text/plain" onChange={(e) => void props.onFileSelect(e)} className="hidden" />
            </label>
          </div>
        ) : (
          <BackupImportPreviewForm
            fileName={props.backupImportFile?.name}
            parsedBackup={parsedBackup}
            importMode={props.importMode}
            setImportMode={props.setImportMode}
            importing={importingBackup}
            showWarnings={props.showImportWarnings}
            setShowWarnings={props.setShowImportWarnings}
            onResetFile={props.onResetFile}
            onCancel={onClose}
            onConfirm={props.onConfirmImport}
          />
        )}
      </div>
    </div>
  );
}
