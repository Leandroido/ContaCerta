import React from 'react';
import { Database, Download, History, RefreshCw, Upload } from 'lucide-react';

interface SettingsBackupSectionProps {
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
  backupFeedback: { type: 'success' | 'error'; text: string } | null;
  setBackupFeedback: (feedback: { type: 'success' | 'error'; text: string } | null) => void;
  onRefreshHistory: () => Promise<void>;
  onLoadOlderHistory?: () => Promise<void>;
  onExportCsv: () => Promise<void>;
  onExportJson: () => Promise<void>;
  onExportSql: () => Promise<void>;
  onOpenImportModal: () => void;
}

/**
 * Seção de sincronização, carregamento sob demanda de registros antigos e exportação/importação de backups.
 */
export function SettingsBackupSection({
  customersCount, productsCount, ingredientsCount, salesCount, saleItemsCount, paymentsCount,
  hasLargeHistory, syncingHistory, hasTruncatedHistory, loadingOlderHistory, canImportBackup,
  backupFeedback, setBackupFeedback, onRefreshHistory, onLoadOlderHistory,
  onExportCsv, onExportJson, onExportSql, onOpenImportModal,
}: SettingsBackupSectionProps) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-slate-700" />
            <h2 className="text-base font-semibold text-slate-900">Backup do Banco de Dados</h2>
          </div>
          <p className="text-xs text-slate-500">
            Exporte ou restaure todo o histórico da empresa ativa (empresa, produtos, clientes, vendas, itens e pagamentos) em CSV, JSON ou SQL.
          </p>
          <p className="text-xs font-mono text-slate-600 pt-0.5">
            {customersCount} {customersCount === 1 ? 'cliente' : 'clientes'} · {productsCount}{' '}
            {productsCount === 1 ? 'produto' : 'produtos'} · {ingredientsCount}{' '}
            {ingredientsCount === 1 ? 'ingrediente' : 'ingredientes'} · {salesCount}{' '}
            {salesCount === 1 ? 'venda' : 'vendas'} · {saleItemsCount}{' '}
            {saleItemsCount === 1 ? 'item' : 'itens'} · {paymentsCount}{' '}
            {paymentsCount === 1 ? 'pagamento' : 'pagamentos'}
          </p>
          {hasLargeHistory && (
            <p className="text-xs text-slate-500">
              Modo de histórico grande ativo (paginação automática sem limite de 500 registros).
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={syncingHistory}
            onClick={() => {
              setBackupFeedback(null);
              void onRefreshHistory()
                .then(() => {
                  setBackupFeedback({ type: 'success', text: 'Histórico completo sincronizado com a nuvem.' });
                })
                .catch((err) => {
                  setBackupFeedback({
                    type: 'error',
                    text: err instanceof Error ? err.message : 'Erro ao atualizar histórico.',
                  });
                });
            }}
            className="min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-2 px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap disabled:opacity-60"
          >
            <RefreshCw className={`w-4 h-4 shrink-0 ${syncingHistory ? 'animate-spin' : ''}`} />
            {syncingHistory ? 'Sincronizando...' : 'Atualizar histórico'}
          </button>
          {hasTruncatedHistory && onLoadOlderHistory && (
            <button
              type="button"
              disabled={loadingOlderHistory}
              onClick={() => void onLoadOlderHistory()}
              className="min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-2 px-3.5 py-2 text-sm font-medium text-amber-800 bg-amber-50 border border-amber-300 hover:bg-amber-100 rounded-lg transition-colors whitespace-nowrap disabled:opacity-60"
            >
              <History className={`w-4 h-4 shrink-0 ${loadingOlderHistory ? 'animate-spin' : ''}`} />
              {loadingOlderHistory ? 'Carregando antigos...' : 'Carregar registros antigos'}
            </button>
          )}
          <button
            type="button"
            onClick={() => void onExportCsv()}
            className="min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
          >
            <Download className="w-4 h-4 shrink-0" />
            Exportar CSV
          </button>
          <button
            type="button"
            onClick={() => void onExportJson()}
            className="min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
          >
            <Download className="w-4 h-4 shrink-0" />
            Exportar JSON
          </button>
          <button
            type="button"
            onClick={() => void onExportSql()}
            className="min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
          >
            <Download className="w-4 h-4 shrink-0" />
            Exportar SQL
          </button>
          {canImportBackup && (
            <button
              type="button"
              onClick={onOpenImportModal}
              className="min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap"
            >
              <Upload className="w-4 h-4 shrink-0" />
              Importar Backup
            </button>
          )}
        </div>
      </div>

      {backupFeedback && (
        <div
          className={`p-3 text-xs font-medium rounded-lg border ${
            backupFeedback.type === 'error'
              ? 'text-red-800 bg-red-50 border-red-200'
              : 'text-emerald-800 bg-emerald-50 border-emerald-200'
          }`}
        >
          {backupFeedback.text}
        </div>
      )}
    </div>
  );
}
