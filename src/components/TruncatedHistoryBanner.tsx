import { useState } from 'react';
import { History } from 'lucide-react';

interface TruncatedHistoryBannerProps {
  hasTruncatedHistory?: boolean;
  loadingOlderHistory?: boolean;
  onLoadOlderHistory?: () => Promise<void>;
  message?: string;
  className?: string;
}

/**
 * Alerta exibido quando coleções paginadas atingem o limite inicial no Firestore,
 * permitindo carregar períodos mais antigos antes de analisar saldos ou relatórios.
 */
export function TruncatedHistoryBanner({
  hasTruncatedHistory,
  loadingOlderHistory = false,
  onLoadOlderHistory,
  message = 'Há registros mais antigos de vendas e recebimentos que ainda não foram carregados na memória. Os saldos e relatórios podem estar parciais.',
  className = '',
}: TruncatedHistoryBannerProps) {
  const [loadError, setLoadError] = useState<string | null>(null);

  if (!hasTruncatedHistory || !onLoadOlderHistory) {
    return null;
  }

  const handleLoadClick = async () => {
    setLoadError(null);
    try {
      await onLoadOlderHistory();
    } catch {
      setLoadError('Não foi possível carregar os registros antigos. Tente novamente.');
    }
  };

  return (
    <div
      role="status"
      className={`p-3.5 bg-amber-50 border border-amber-200 rounded-xl flex flex-col gap-2 text-xs sm:text-sm ${className}`.trim()}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-amber-900 font-medium">
          <History className="w-4 h-4 text-amber-700 shrink-0" />
          <span>{message}</span>
        </div>
        <button
          type="button"
          disabled={loadingOlderHistory}
          onClick={() => void handleLoadClick()}
          className="min-h-[38px] px-3.5 py-1.5 font-medium text-amber-900 bg-amber-100 hover:bg-amber-200 rounded-lg transition-colors whitespace-nowrap disabled:opacity-60 self-start sm:self-auto"
        >
          {loadingOlderHistory ? 'Carregando...' : 'Carregar registros antigos'}
        </button>
      </div>
      {loadError && (
        <p role="alert" className="text-red-700 font-medium">
          {loadError}
        </p>
      )}
    </div>
  );
}
