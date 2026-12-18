/**
 * Estados vazios da listagem de clientes na Visão Geral (busca sem resultado, sem atraso ou tudo quitado).
 */
import { Plus, UserPlus } from 'lucide-react';
import type { OverviewQuickFilter } from '@/src/types/overview';

interface OverviewEmptyCustomersStateProps {
  isSearching: boolean;
  trimmedSearch: string;
  quickFilter: OverviewQuickFilter;
  canEdit: boolean;
  hasAnyCustomers: boolean;
  onQuickCreateCustomer: (name: string) => void;
  onResetQuickFilter: () => void;
  onNewSale: () => void;
}

/** Renderiza mensagem contextual e atalho de ação quando nenhum cliente é exibido. */
export function OverviewEmptyCustomersState({
  isSearching,
  trimmedSearch,
  quickFilter,
  canEdit,
  hasAnyCustomers,
  onQuickCreateCustomer,
  onResetQuickFilter,
  onNewSale,
}: OverviewEmptyCustomersStateProps) {
  if (isSearching) {
    return (
      <div className="py-10 px-6 text-center space-y-3">
        <p className="text-sm font-medium text-slate-900">
          Nenhum cliente encontrado para “{trimmedSearch}”
        </p>
        <p className="text-xs text-slate-500">
          Verifique o nome digitado ou cadastre um novo cliente agora mesmo.
        </p>
        {canEdit && (
          <div className="pt-1 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => onQuickCreateCustomer(trimmedSearch)}
              className="min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors"
            >
              <UserPlus className="w-4 h-4" />
              Cadastrar “{trimmedSearch}”
            </button>
          </div>
        )}
      </div>
    );
  }

  if (quickFilter !== 'open') {
    return (
      <div className="py-10 px-6 text-center space-y-2">
        <p className="text-sm font-medium text-slate-900">Nenhum cliente em atraso</p>
        <p className="text-xs text-slate-500">
          Alterne para “Em aberto” para visualizar todos os clientes com saldo pendente.
        </p>
        <div className="pt-1">
          <button
            type="button"
            onClick={onResetQuickFilter}
            className="inline-flex items-center gap-2 px-3.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
          >
            Ver todos em aberto
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="py-10 px-6 text-center space-y-2">
      <p className="text-sm font-medium text-slate-900">Nenhum saldo devedor em aberto</p>
      <p className="text-xs text-slate-500">
        Todas as vendas registradas estão quitadas ou nenhuma venda a prazo foi lançada ainda.
      </p>
      {canEdit && hasAnyCustomers && (
        <div className="pt-2">
          <button
            type="button"
            onClick={onNewSale}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg"
          >
            <Plus className="w-3.5 h-3.5" />
            Lançar Venda a Prazo
          </button>
        </div>
      )}
    </div>
  );
}
