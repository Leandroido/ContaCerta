import React, { useEffect } from 'react';
import { Check, ChevronDown, FileUp, Upload, X } from 'lucide-react';
import type { ParsedWorkspaceBackup } from '@/src/utils/databaseRestore';

interface BackupImportModalProps {
  open: boolean;
  onClose: () => void;
  backupImportFile: File | null;
  parsedBackup: ParsedWorkspaceBackup | null;
  backupParseError: string | null;
  importMode: 'skip_existing' | 'update_existing';
  setImportMode: (mode: 'skip_existing' | 'update_existing') => void;
  importingBackup: boolean;
  importSummaryResult: {
    importedCount: number;
    updatedCount: number;
    skippedCount: number;
  } | null;
  showImportWarnings: boolean;
  setShowImportWarnings: React.Dispatch<React.SetStateAction<boolean>>;
  onFileSelect: (e: React.ChangeEvent<HTMLInputElement>) => Promise<void>;
  onResetFile: () => void;
  onConfirmImport: () => Promise<void>;
}

/**
 * Modal de pré-visualização e restauração de backup CSV da empresa.
 * Suporta fechamento via teclado (tecla Escape).
 */
export function BackupImportModal({
  open,
  onClose,
  backupImportFile,
  parsedBackup,
  backupParseError,
  importMode,
  setImportMode,
  importingBackup,
  importSummaryResult,
  showImportWarnings,
  setShowImportWarnings,
  onFileSelect,
  onResetFile,
  onConfirmImport,
}: BackupImportModalProps) {
  useEffect(() => {
    if (!open) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && !importingBackup) {
        onClose();
      }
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
            <h2 className="text-lg font-semibold text-slate-900">Importar Backup de Empresa (CSV)</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Selecione um arquivo de backup CSV gerado pelo ContaCerta para restaurar produtos, clientes, vendas e históricos.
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
          <div className="space-y-4 py-3 text-center">
            <div className="w-12 h-12 bg-emerald-100 text-emerald-800 rounded-lg flex items-center justify-center mx-auto">
              <Check className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-semibold text-slate-900">Backup importado com sucesso!</h3>
              <p className="text-xs text-slate-600 font-mono">
                {importSummaryResult.importedCount} registros criados · {importSummaryResult.updatedCount}{' '}
                atualizados · {importSummaryResult.skippedCount} ignorados
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg whitespace-nowrap"
            >
              Concluir
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {!parsedBackup ? (
              <div className="border-2 border-dashed border-slate-300 rounded-xl p-6 text-center space-y-3 bg-slate-50/50">
                <FileUp className="w-8 h-8 text-slate-400 mx-auto" />
                <div className="space-y-1">
                  <p className="text-sm font-medium text-slate-900">Escolha o arquivo .csv do backup</p>
                  <p className="text-xs text-slate-500">O arquivo será analisado localmente com segurança.</p>
                </div>
                <label className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer whitespace-nowrap">
                  <Upload className="w-4 h-4 shrink-0" />
                  <span>Selecionar Arquivo CSV</span>
                  <input
                    type="file"
                    accept=".csv,text/csv"
                    onChange={(e) => void onFileSelect(e)}
                    className="hidden"
                  />
                </label>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900 truncate">{backupImportFile?.name}</span>
                    <button
                      type="button"
                      onClick={onResetFile}
                      className="text-xs text-indigo-700 hover:underline whitespace-nowrap shrink-0"
                    >
                      Trocar arquivo
                    </button>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 font-mono text-slate-600">
                    <div>
                      Produtos: <strong>{parsedBackup.products.length}</strong>
                    </div>
                    <div>
                      Clientes: <strong>{parsedBackup.customers.length}</strong>
                    </div>
                    <div>
                      Vendas: <strong>{parsedBackup.sales.length}</strong>
                    </div>
                    <div>
                      Insumos: <strong>{parsedBackup.ingredients.length}</strong>
                    </div>
                  </div>
                  {parsedBackup.warnings.length > 0 && (
                    <div className="pt-2 border-t border-slate-200">
                      <button
                        type="button"
                        onClick={() => setShowImportWarnings((v) => !v)}
                        className="text-amber-800 font-medium hover:underline flex items-center gap-1"
                      >
                        <span>{parsedBackup.warnings.length} aviso(s) detectado(s)</span>
                        <ChevronDown
                          className={`w-3.5 h-3.5 transition-transform ${showImportWarnings ? 'rotate-180' : ''}`}
                        />
                      </button>
                      {showImportWarnings && (
                        <ul className="mt-2 space-y-1 text-amber-800 max-h-32 overflow-y-auto pl-4 list-disc font-sans">
                          {parsedBackup.warnings.map((w, idx) => (
                            <li key={idx}>{w}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-medium text-slate-700">
                    Modo de conflito (IDs duplicados):
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setImportMode('skip_existing')}
                      className={`p-3 text-xs font-medium rounded-xl border text-left transition-colors ${
                        importMode === 'skip_existing'
                          ? 'border-slate-900 bg-slate-900 text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <p className="font-semibold">Ignorar existentes</p>
                      <p
                        className={
                          importMode === 'skip_existing' ? 'text-slate-300 text-[11px]' : 'text-slate-500 text-[11px]'
                        }
                      >
                        Mantém os registros atuais se já existirem no banco.
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => setImportMode('update_existing')}
                      className={`p-3 text-xs font-medium rounded-xl border text-left transition-colors ${
                        importMode === 'update_existing'
                          ? 'border-slate-900 bg-slate-900 text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <p className="font-semibold">Atualizar existentes</p>
                      <p
                        className={
                          importMode === 'update_existing' ? 'text-slate-300 text-[11px]' : 'text-slate-500 text-[11px]'
                        }
                      >
                        Sobrescreve com os dados do arquivo de backup.
                      </p>
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    disabled={importingBackup}
                    onClick={onClose}
                    className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg whitespace-nowrap"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    disabled={importingBackup}
                    onClick={() => void onConfirmImport()}
                    className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg disabled:opacity-60 whitespace-nowrap"
                  >
                    <Upload className="w-4 h-4 shrink-0" />
                    <span>{importingBackup ? 'Importando...' : 'Confirmar Importação'}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
