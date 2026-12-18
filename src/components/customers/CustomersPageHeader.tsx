/**
 * Cabeçalho fixo, alertas de erro e aviso de histórico truncado da página de Clientes.
 */
import { Plus, X } from 'lucide-react';
import { TruncatedHistoryBanner } from '@/src/components/TruncatedHistoryBanner';

interface CustomersPageHeaderProps {
  canEdit: boolean;
  actionError: string | null;
  setActionError: (error: string | null) => void;
  hasTruncatedHistory?: boolean;
  loadingOlderHistory?: boolean;
  onLoadOlderHistory?: () => Promise<void>;
  onOpenCreate: () => void;
}

/** Renderiza título da página, botão principal de cadastro e banners informativos. */
export function CustomersPageHeader({
  canEdit,
  actionError,
  setActionError,
  hasTruncatedHistory,
  loadingOlderHistory,
  onLoadOlderHistory,
  onOpenCreate,
}: CustomersPageHeaderProps) {
  return (
    <>
      <div
        className={
          canEdit
            ? 'sticky top-0 z-30 -mx-4 px-4 sm:-mx-8 sm:px-8 -mt-2 pt-2 pb-3 bg-slate-50/95 backdrop-blur-sm border-b border-slate-200/80 flex flex-col md:flex-row md:items-end justify-between gap-3 md:gap-4'
            : 'hidden md:flex md:items-end justify-between gap-4'
        }
      >
        <div className="hidden md:block">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Cadastro de Clientes</h1>
          <p className="text-sm text-slate-600 mt-1">
            Mantenha os dados de contato, limite de crédito e acompanhe o saldo devedor de cada cliente.
          </p>
        </div>

        {canEdit && (
          <button
            type="button"
            onClick={onOpenCreate}
            className="w-full md:w-auto min-h-[44px] md:min-h-0 inline-flex items-center justify-center gap-2 px-4 py-2.5 md:py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            Cadastrar Cliente
          </button>
        )}
      </div>

      {actionError && (
        <div className="p-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg flex items-center justify-between gap-2">
          <span>{actionError}</span>
          <button
            type="button"
            onClick={() => setActionError(null)}
            aria-label="Fechar aviso"
            className="text-red-700 hover:text-red-900 p-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <TruncatedHistoryBanner
        hasTruncatedHistory={hasTruncatedHistory}
        loadingOlderHistory={loadingOlderHistory}
        onLoadOlderHistory={onLoadOlderHistory}
      />
    </>
  );
}
