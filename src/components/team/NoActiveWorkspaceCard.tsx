interface NoActiveWorkspaceCardProps {
  isMaster: boolean;
  onNavigateToSettings?: () => void;
}

/** Estado vazio exibido na tela de equipe quando não há empresa selecionada. */
export function NoActiveWorkspaceCard({ isMaster, onNavigateToSettings }: NoActiveWorkspaceCardProps) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-6 text-center space-y-3">
      <div className="space-y-1">
        <p className="text-sm font-semibold text-slate-900">Nenhuma empresa ativa no momento</p>
        <p className="text-xs text-slate-500">
          {isMaster
            ? 'Crie ou selecione uma empresa na página de Configurações para gerenciar equipe e convites.'
            : 'Aguarde um convite ou selecione uma empresa em Configurações.'}
        </p>
      </div>
      {onNavigateToSettings && (
        <button
          type="button"
          onClick={onNavigateToSettings}
          className="min-h-[40px] inline-flex items-center justify-center px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap"
        >
          Ir para Configurações
        </button>
      )}
    </div>
  );
}
