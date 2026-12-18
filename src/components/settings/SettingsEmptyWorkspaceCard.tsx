import { Building2 } from 'lucide-react';

interface SettingsEmptyWorkspaceCardProps {
  isMaster: boolean;
}

/**
 * Estado vazio exibido nas Configurações quando nenhuma empresa está selecionada.
 */
export function SettingsEmptyWorkspaceCard({ isMaster }: SettingsEmptyWorkspaceCardProps) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-6 text-center space-y-2">
      <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center mx-auto">
        <Building2 className="w-5 h-5" />
      </div>
      <p className="text-sm font-semibold text-slate-900">Nenhuma empresa selecionada no momento</p>
      <p className="text-xs text-slate-500 max-w-md mx-auto">
        {isMaster
          ? 'Use o formulário acima para criar uma empresa ou selecione uma já existente para configurar cadastros auxiliares e backups.'
          : 'Quando um administrador adicionar seu e-mail a uma empresa, as configurações dela aparecerão aqui.'}
      </p>
    </div>
  );
}
