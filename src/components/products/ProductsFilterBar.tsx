import { Search } from 'lucide-react';

interface ProductsFilterBarProps {
  search: string;
  setSearch: (val: string) => void;
  categoryFilter: string;
  setCategoryFilter: (val: string) => void;
  categoryOptions: string[];
  statusFilter: 'all' | 'active' | 'inactive';
  setStatusFilter: (val: 'all' | 'active' | 'inactive') => void;
}

const STATUS_TABS = [
  { id: 'all', label: 'Todos' },
  { id: 'active', label: 'Ativos' },
  { id: 'inactive', label: 'Inativos' },
] as const;

/**
 * Barra de busca, filtro de categoria e alternância de status da grade de produtos.
 */
export function ProductsFilterBar({
  search,
  setSearch,
  categoryFilter,
  setCategoryFilter,
  categoryOptions,
  statusFilter,
  setStatusFilter,
}: ProductsFilterBarProps) {
  return (
    <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
      <div className="relative flex-1 max-w-md">
        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar por nome, código ou categoria..."
          className="w-full min-h-[44px] sm:min-h-0 pl-9 pr-3 py-2 text-base sm:text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900"
        />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          aria-label="Filtrar por categoria"
          className="flex-1 sm:flex-none min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-sm bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-900"
        >
          <option value="all">Todas as categorias</option>
          {categoryOptions.map((cat) => (
            <option key={cat} value={cat}>{cat}</option>
          ))}
        </select>

        <div className="flex-1 sm:flex-none flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          {STATUS_TABS.map((tabItem) => (
            <button
              key={tabItem.id}
              type="button"
              onClick={() => setStatusFilter(tabItem.id)}
              className={`flex-1 sm:flex-none min-h-[40px] sm:min-h-0 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                statusFilter === tabItem.id
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tabItem.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
