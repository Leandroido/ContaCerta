import React from 'react';
import { AlertTriangle, Check, Copy, Search, Trash2 } from 'lucide-react';
import { ErrorLogEntryItem } from '@/src/components/settings/errorLogs/ErrorLogEntryItem';
import type { AppErrorLogEntry, AppErrorSource } from '@/src/types/ledger';

interface SettingsErrorLogsSectionProps {
  hasActiveWorkspace: boolean;
  canManageCloudLogs: boolean;
  currentBuildId: string;
  mergedErrorLogs: AppErrorLogEntry[];
  filteredErrorLogs: AppErrorLogEntry[];
  errorSearch: string;
  setErrorSearch: (value: string) => void;
  errorSourceFilter: 'all' | AppErrorSource;
  setErrorSourceFilter: (value: 'all' | AppErrorSource) => void;
  expandedErrorIds: Record<string, boolean>;
  setExpandedErrorIds: React.Dispatch<React.SetStateAction<Record<string, boolean>>>;
  copiedErrorLog: boolean;
  clearingErrorLogs: boolean;
  errorLogFeedback: string | null;
  onCopyErrorLogs: () => Promise<void>;
  onClearErrorLogs: () => Promise<void>;
}

/** Seção de visualização, filtro, cópia e limpeza de registros de erro locais e da nuvem. */
export function SettingsErrorLogsSection({
  hasActiveWorkspace, canManageCloudLogs, currentBuildId, mergedErrorLogs, filteredErrorLogs,
  errorSearch, setErrorSearch, errorSourceFilter, setErrorSourceFilter,
  expandedErrorIds, setExpandedErrorIds, copiedErrorLog, clearingErrorLogs,
  errorLogFeedback, onCopyErrorLogs, onClearErrorLogs,
}: SettingsErrorLogsSectionProps) {
  const handleToggleExpand = (entryId: string) =>
    setExpandedErrorIds((prev) => ({ ...prev, [entryId]: !prev[entryId] }));

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-slate-700 shrink-0" />
            <h2 className="text-base font-semibold text-slate-900">
              Log de Erros ({mergedErrorLogs.length})
            </h2>
          </div>
          <p className="text-xs text-slate-500">
            {canManageCloudLogs && hasActiveWorkspace
              ? 'Registra falhas de permissão, rede e execução da equipe na empresa ativa e neste dispositivo.'
              : 'Registra falhas de permissão, rede e execução ocorridas neste dispositivo.'}{' '}
            <span className="font-mono text-slate-600">Build: {currentBuildId}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={filteredErrorLogs.length === 0}
            onClick={() => void onCopyErrorLogs()}
            className="min-h-[40px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap disabled:opacity-50"
          >
            {copiedErrorLog ? <Check className="w-3.5 h-3.5 text-emerald-700 shrink-0" /> : <Copy className="w-3.5 h-3.5 shrink-0" />}
            {copiedErrorLog ? 'Copiado' : 'Copiar log'}
          </button>
          <button
            type="button"
            disabled={clearingErrorLogs || mergedErrorLogs.length === 0}
            onClick={() => void onClearErrorLogs()}
            className="min-h-[40px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-lg transition-colors whitespace-nowrap disabled:opacity-50"
          >
            <Trash2 className="w-3.5 h-3.5 shrink-0" />
            {clearingErrorLogs ? 'Limpando...' : 'Limpar log'}
          </button>
        </div>
      </div>

      {errorLogFeedback && (
        <p className="text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
          {errorLogFeedback}
        </p>
      )}

      {mergedErrorLogs.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
          <div className="sm:col-span-8 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={errorSearch}
              onChange={(e) => setErrorSearch(e.target.value)}
              placeholder="Buscar por mensagem, caminho ou usuário..."
              className="w-full min-h-[40px] pl-9 pr-3 py-1.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>
          <div className="sm:col-span-4">
            <select
              value={errorSourceFilter}
              onChange={(e) => setErrorSourceFilter(e.target.value as 'all' | AppErrorSource)}
              className="w-full min-h-[40px] px-3 py-1.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
            >
              <option value="all">Todas as origens</option>
              <option value="firestore">Banco de dados</option>
              <option value="runtime">Execução</option>
              <option value="promise">Assíncrono</option>
              <option value="boundary">Interface</option>
              <option value="action">Operação</option>
            </select>
          </div>
        </div>
      )}

      {filteredErrorLogs.length === 0 ? (
        <div className="border border-dashed border-slate-200 rounded-lg p-5 text-center text-xs text-slate-500">
          {mergedErrorLogs.length === 0
            ? 'Nenhum erro registrado recentemente.'
            : 'Nenhum erro encontrado para os filtros selecionados.'}
        </div>
      ) : (
        <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg max-h-[420px] overflow-y-auto">
          {filteredErrorLogs.map((entry) => (
            <ErrorLogEntryItem
              key={entry.id}
              entry={entry}
              isExpanded={Boolean(expandedErrorIds[entry.id])}
              onToggleExpand={handleToggleExpand}
            />
          ))}
        </div>
      )}
    </div>
  );
}
