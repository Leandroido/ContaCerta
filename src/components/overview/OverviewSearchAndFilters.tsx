/**
 * Barra de busca por cliente e abas de filtro rápido de cobrança na Visão Geral.
 */
import { Search, X } from 'lucide-react';
import type { OverviewQuickFilter } from '@/src/types/overview';

interface OverviewSearchAndFiltersProps {
  loading: boolean;
  searchQuery: string;
  setSearchQuery: (value: string) => void;
  isSearching: boolean;
  quickFilter: OverviewQuickFilter;
  setQuickFilter: (filter: OverviewQuickFilter) => void;
  openCount: number;
  overdueCount: number;
}

/** Exibe campo de busca e seletor rápido entre saldos em aberto e em atraso. */
export function OverviewSearchAndFilters({
  loading,
  searchQuery,
  setSearchQuery,
  isSearching,
  quickFilter,
  setQuickFilter,
  openCount,
  overdueCount,
}: OverviewSearchAndFiltersProps) {
  return (
    <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 space-y-3">
      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Buscar cliente por nome..."
          className="w-full min-h-[44px] sm:min-h-0 pl-9 pr-10 py-2 text-base sm:text-sm bg-slate-50 focus:bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900 transition-colors"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            aria-label="Limpar busca"
            className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] inline-flex items-center justify-center text-slate-400 hover:text-slate-700 rounded-md"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {!loading && !isSearching && openCount > 0 && (
        <div
          role="group"
          aria-label="Filtros rápidos de cobrança"
          className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto"
        >
          {(
            [
              { id: 'open', label: `Em aberto (${openCount})` },
              { id: 'overdue', label: `Em atraso (${overdueCount})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setQuickFilter(tab.id)}
              className={`flex-1 sm:flex-none min-h-[38px] sm:min-h-0 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                quickFilter === tab.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
