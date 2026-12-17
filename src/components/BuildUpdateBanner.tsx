import React, { useEffect, useState } from 'react';
import { RefreshCw, X } from 'lucide-react';
import {
  applyPendingBuildUpdate,
  dismissPendingBuildUpdate,
  getPendingBuildUpdate,
  subscribePendingBuildUpdate,
} from '@/src/services/appUpdateService';

/**
 * Aviso discreto exibido quando há uma nova versão publicada.
 * A atualização só ocorre quando o usuário clica em "Atualizar",
 * evitando perda de dados em cadastros ou lançamentos em andamento.
 */
export function BuildUpdateBanner() {
  const [pendingBuildId, setPendingBuildId] = useState<string | null>(() => getPendingBuildUpdate());
  const [applying, setApplying] = useState(false);

  useEffect(() => {
    return subscribePendingBuildUpdate(setPendingBuildId);
  }, []);

  if (!pendingBuildId) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="no-print fixed bottom-20 lg:bottom-4 right-4 z-50 flex items-center gap-3 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-medium text-white shadow-lg border border-slate-700"
    >
      <span>Nova versão disponível</span>
      <button
        type="button"
        disabled={applying}
        onClick={() => {
          setApplying(true);
          void applyPendingBuildUpdate();
        }}
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white text-slate-900 hover:bg-slate-100 font-semibold transition-colors disabled:opacity-60"
      >
        <RefreshCw className={`w-3.5 h-3.5 ${applying ? 'animate-spin' : ''}`} />
        {applying ? 'Atualizando...' : 'Atualizar'}
      </button>
      <button
        type="button"
        onClick={dismissPendingBuildUpdate}
        aria-label="Adiar atualização"
        className="p-1 text-slate-300 hover:text-white rounded"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
