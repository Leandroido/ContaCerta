import { Building2 } from 'lucide-react';

/** Esqueleto de carregamento exibido durante importação sob demanda de páginas secundárias. */
export function PageSkeleton() {
  return (
    <div className="space-y-4 animate-pulse py-2">
      <div className="h-6 bg-slate-200/80 rounded w-1/4" />
      <div className="h-28 bg-slate-200/50 rounded-xl" />
      <div className="h-64 bg-slate-200/50 rounded-xl" />
    </div>
  );
}

interface EmptyWorkspaceNoticeProps {
  onGoToSettings: () => void;
}

/** Aviso exibido quando ainda não há empresa ativa selecionada ou cadastrada. */
export function EmptyWorkspaceNotice({ onGoToSettings }: EmptyWorkspaceNoticeProps) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 text-center space-y-4 max-w-lg mx-auto my-6">
      <div className="w-11 h-11 rounded-xl bg-slate-100 text-slate-800 flex items-center justify-center mx-auto">
        <Building2 className="w-5 h-5" />
      </div>
      <div className="space-y-1">
        <h2 className="text-base font-semibold text-slate-900">Nenhuma empresa cadastrada</h2>
        <p className="text-sm text-slate-600">
          Crie uma empresa em Configurações para começar a gerenciar produtos, clientes e contas a receber.
        </p>
      </div>
      <button
        type="button"
        onClick={onGoToSettings}
        className="min-h-[44px] inline-flex items-center justify-center px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors"
      >
        Ir para Configurações
      </button>
    </div>
  );
}
