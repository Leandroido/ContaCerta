import React from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import type { AppErrorLogEntry, AppErrorSource } from '@/src/types/ledger';

const SOURCE_LABELS: Record<AppErrorSource, string> = {
  firestore: 'Banco de dados',
  runtime: 'Execução',
  promise: 'Assíncrono',
  boundary: 'Interface',
  action: 'Operação',
};

interface ErrorLogEntryItemProps {
  entry: AppErrorLogEntry;
  isExpanded: boolean;
  onToggleExpand: (entryId: string) => void;
}

/**
 * Item individual da lista de log de erros com metadados de origem, operação e expansão de detalhes técnicos.
 */
export function ErrorLogEntryItem({ entry, isExpanded, onToggleExpand }: ErrorLogEntryItemProps) {
  return (
    <div className="p-3.5 space-y-1.5 border-l-2 border-l-red-500">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          <span className="font-semibold text-slate-800">
            {SOURCE_LABELS[entry.source] ?? entry.source}
          </span>
          {entry.operation && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-slate-700">{entry.operation}</span>
            </>
          )}
          {entry.userEmail && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono truncate">{entry.userEmail}</span>
            </>
          )}
        </div>
        <span className="font-mono shrink-0">
          {new Date(entry.createdAtMs).toLocaleString('pt-BR')}
        </span>
      </div>

      <p className="text-sm font-medium text-slate-900 break-words">{entry.message}</p>

      {entry.path && (
        <p className="font-mono text-xs text-slate-600 break-all">Caminho: {entry.path}</p>
      )}

      {(entry.details || entry.buildId) && (
        <div className="pt-1 flex items-center justify-between gap-2">
          <span className="font-mono text-[11px] text-slate-400">
            {entry.origin === 'cloud' ? 'Nuvem' : 'Local'} · Build {entry.buildId || 'dev'}
          </span>
          {entry.details && (
            <button
              type="button"
              onClick={() => onToggleExpand(entry.id)}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 hover:text-slate-900 whitespace-nowrap"
            >
              {isExpanded ? (
                <>
                  <ChevronUp className="w-3.5 h-3.5 shrink-0" />
                  Ocultar detalhes
                </>
              ) : (
                <>
                  <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                  Ver detalhes
                </>
              )}
            </button>
          )}
        </div>
      )}

      {isExpanded && entry.details && (
        <pre className="mt-2 p-2.5 bg-slate-50 border border-slate-200 rounded text-[11px] font-mono text-slate-700 whitespace-pre-wrap break-all overflow-x-auto">
          {entry.details}
        </pre>
      )}
    </div>
  );
}
