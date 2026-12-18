/**
 * Controles de busca textual e abas de filtro de situação da carteira de Clientes.
 */
import { Search } from 'lucide-react';
import type { CustomerFilterTab } from '@/src/types/customersPage';

interface CustomersSearchAndTabsProps {
  search: string;
  setSearch: (value: string) => void;
  filter: CustomerFilterTab;
  setFilter: (value: CustomerFilterTab) => void;
}

/** Exibe campo de pesquisa por nome/telefone/documento e abas de filtro rápido. */
export function CustomersSearchAndTabs({
  search,
  setSearch,
  filter,
  setFilter,
}: CustomersSearchAndTabsProps) {
  return (
    <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
      <div className="relative flex-1 max-w-md">
        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar por nome, telefone ou CPF/CNPJ..."
          className="w-full min-h-[44px] sm:min-h-0 pl-9 pr-3 py-2 text-base sm:text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900"
        />
      </div>

      <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
        {(
          [
            { id: 'all', label: 'Todos' },
            { id: 'owing', label: 'Com Saldo' },
            { id: 'overdue', label: 'Em Atraso' },
            { id: 'settled', label: 'Quitados' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`flex-1 sm:flex-none min-h-[40px] sm:min-h-0 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              filter === tab.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>
    </div>
  );
}
