import { Search } from 'lucide-react';

export type SalesViewTab = 'sales' | 'items' | 'payments';

interface SalesControlsBarProps {
  search: string;
  setSearch: (value: string) => void;
  tab: SalesViewTab;
  setTab: (tab: SalesViewTab) => void;
  salesCount: number;
  itemsCount: number;
  paymentsCount: number;
}

/**
 * Barra de busca textual e alternância entre as abas de Vendas, Itens e Pagamentos.
 */
export function SalesControlsBar({
  search,
  setSearch,
  tab,
  setTab,
  salesCount,
  itemsCount,
  paymentsCount,
}: SalesControlsBarProps) {
  const tabs: Array<{ id: SalesViewTab; label: string }> = [
    { id: 'sales', label: `Vendas (${salesCount})` },
    { id: 'items', label: `Itens (${itemsCount})` },
    { id: 'payments', label: `Pagamentos (${paymentsCount})` },
  ];

  return (
    <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
      <div className="relative flex-1 max-w-md">
        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar produto, cliente ou observação..."
          className="w-full min-h-[44px] sm:min-h-0 pl-9 pr-3 py-2 text-base sm:text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900"
        />
      </div>

      <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`flex-1 sm:flex-none min-h-[40px] sm:min-h-0 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              tab === item.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>
    </div>
  );
}
