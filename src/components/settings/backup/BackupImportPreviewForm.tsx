import React from 'react';
import { ChevronDown, Upload } from 'lucide-react';
import type { BackupConflictMode } from '@/src/types/backupImportModal';
import type { ParsedWorkspaceBackup } from '@/src/utils/databaseRestore';

interface BackupImportPreviewFormProps {
  fileName?: string;
  parsedBackup: ParsedWorkspaceBackup;
  importMode: BackupConflictMode;
  setImportMode: (mode: BackupConflictMode) => void;
  importing: boolean;
  showWarnings: boolean;
  setShowWarnings: React.Dispatch<React.SetStateAction<boolean>>;
  onResetFile: () => void;
  onCancel: () => void;
  onConfirm: () => Promise<void>;
}

/**
 * Pré-visualização quantitativa do backup (CSV/JSON/SQL) analisado, avisos de leitura e seleção do modo de conflito.
 */
export function BackupImportPreviewForm(props: BackupImportPreviewFormProps) {
  const { parsedBackup, importMode, importing, showWarnings } = props;

  return (
    <div className="space-y-4">
      <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2 text-xs">
        <div className="flex items-center justify-between gap-2">
          <span className="font-semibold text-slate-900 truncate">{props.fileName}</span>
          <button
            type="button"
            onClick={props.onResetFile}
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
              onClick={() => props.setShowWarnings((v) => !v)}
              className="text-amber-800 font-medium hover:underline flex items-center gap-1"
            >
              <span>{parsedBackup.warnings.length} aviso(s) detectado(s)</span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform ${showWarnings ? 'rotate-180' : ''}`}
              />
            </button>
            {showWarnings && (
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
        <label className="text-xs font-medium text-slate-700">Modo de conflito (IDs duplicados):</label>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => props.setImportMode('skip_existing')}
            className={`p-3 text-xs font-medium rounded-xl border text-left transition-colors ${
              importMode === 'skip_existing'
                ? 'border-slate-900 bg-slate-900 text-white'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <p className="font-semibold">Ignorar existentes</p>
            <p className={importMode === 'skip_existing' ? 'text-slate-300 text-[11px]' : 'text-slate-500 text-[11px]'}>
              Mantém os registros atuais se já existirem no banco.
            </p>
          </button>
          <button
            type="button"
            onClick={() => props.setImportMode('update_existing')}
            className={`p-3 text-xs font-medium rounded-xl border text-left transition-colors ${
              importMode === 'update_existing'
                ? 'border-slate-900 bg-slate-900 text-white'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <p className="font-semibold">Atualizar existentes</p>
            <p className={importMode === 'update_existing' ? 'text-slate-300 text-[11px]' : 'text-slate-500 text-[11px]'}>
              Sobrescreve com os dados do arquivo de backup.
            </p>
          </button>
        </div>
      </div>

      <div className="flex items-center justify-end gap-2 pt-2">
        <button
          type="button"
          disabled={importing}
          onClick={props.onCancel}
          className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg whitespace-nowrap"
        >
          Cancelar
        </button>
        <button
          type="button"
          disabled={importing}
          onClick={() => void props.onConfirm()}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg disabled:opacity-60 whitespace-nowrap"
        >
          <Upload className="w-4 h-4 shrink-0" />
          <span>{importing ? 'Importando...' : 'Confirmar Importação'}</span>
        </button>
      </div>
    </div>
  );
}
