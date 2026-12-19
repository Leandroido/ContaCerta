import React from 'react';
import { Check } from 'lucide-react';
import type { BackupImportSummaryResult } from '@/src/types/backupImportModal';

interface BackupImportSuccessViewProps {
  summary: BackupImportSummaryResult;
  onClose: () => void;
}

/**
 * Tela de confirmação com contadores de criação, atualização e ignorados após importar um backup CSV.
 */
export function BackupImportSuccessView({ summary, onClose }: BackupImportSuccessViewProps) {
  return (
    <div className="space-y-4 py-3 text-center">
      <div className="w-12 h-12 bg-emerald-100 text-emerald-800 rounded-lg flex items-center justify-center mx-auto">
        <Check className="w-6 h-6" />
      </div>
      <div className="space-y-1">
        <h3 className="text-base font-semibold text-slate-900">Backup importado com sucesso!</h3>
        <p className="text-xs text-slate-600 font-mono">
          {summary.importedCount} registros criados · {summary.updatedCount} atualizados ·{' '}
          {summary.skippedCount} ignorados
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
  );
}
