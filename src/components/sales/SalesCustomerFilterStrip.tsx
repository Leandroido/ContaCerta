import { Search, X } from 'lucide-react';
import { formatBRL, formatDateBR } from '@/src/utils/ledger';
import type { CustomerBalanceSummary } from '@/src/types/ledger';

interface SalesCustomerFilterStripProps {
  totalCustomersCount: number;
  selectedCustomerId: string;
  setSelectedCustomerId: (id: string) => void;
  selectedCustomerSummary: CustomerBalanceSummary | null;
  filteredCustomerBalances: CustomerBalanceSummary[];
  customerFilterQuery: string;
  setCustomerFilterQuery: (q: string) => void;
  dropdownOpen: boolean;
  setDropdownOpen: (open: boolean) => void;
  consolidatedTotals: { due: number; overdue: number };
  periodProfit: { profitCents: number; marginPercent: number | null; uncostedItemsCount: number };
  effectivePeriodStart: string;
  effectivePeriodEnd: string;
}

/**
 * Faixa de escopo com busca/dropdown de cliente e indicadores de saldo a receber, lucro e atraso.
 */
export function SalesCustomerFilterStrip({
  totalCustomersCount, selectedCustomerId, setSelectedCustomerId, selectedCustomerSummary,
  filteredCustomerBalances, customerFilterQuery, setCustomerFilterQuery, dropdownOpen,
  setDropdownOpen, consolidatedTotals, periodProfit, effectivePeriodStart, effectivePeriodEnd,
}: SalesCustomerFilterStripProps) {
  const displayValue = dropdownOpen ? customerFilterQuery : selectedCustomerSummary?.customer.name ?? '';
  const selectCustomer = (id: string) => {
    setSelectedCustomerId(id);
    setCustomerFilterQuery('');
    setDropdownOpen(false);
  };
  const profitColor = periodProfit.profitCents > 0 ? 'text-emerald-700' : periodProfit.profitCents < 0 ? 'text-red-700' : 'text-slate-900';

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex-1 max-w-md">
          <label className="block text-xs font-medium text-slate-500 mb-1.5">Filtrar por cliente</label>
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={displayValue}
              onClick={() => { setDropdownOpen(true); setCustomerFilterQuery(''); }}
              onFocus={() => { setDropdownOpen(true); setCustomerFilterQuery(''); }}
              onBlur={() => { setTimeout(() => setDropdownOpen(false), 200); }}
              onChange={(e) => { setCustomerFilterQuery(e.target.value); setDropdownOpen(true); }}
              placeholder={`Todos os clientes (${totalCustomersCount})...`}
              aria-label="Buscar cliente para filtro"
              className="w-full min-h-[44px] sm:min-h-0 pl-9 pr-9 py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
            {(selectedCustomerId !== 'all' || customerFilterQuery) && (
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => selectCustomer('all')}
                aria-label="Limpar filtro de cliente"
                className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[40px] min-w-[40px] flex items-center justify-center text-slate-400 hover:text-slate-700 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            )}

            {dropdownOpen && (
              <div className="absolute z-20 left-0 right-0 mt-1 bg-white border border-slate-200 rounded-lg shadow-lg max-h-60 overflow-y-auto divide-y divide-slate-100">
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => selectCustomer('all')}
                  className={`w-full min-h-[44px] px-3 py-2 text-left text-sm flex items-center justify-between gap-3 transition-colors ${
                    selectedCustomerId === 'all' ? 'bg-slate-100 font-medium text-slate-900' : 'hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <span>Todos os clientes ({totalCustomersCount})</span>
                </button>
                {filteredCustomerBalances.length === 0 ? (
                  <div className="px-3 py-3 text-xs text-slate-500">
                    Nenhum cliente encontrado para "{customerFilterQuery}".
                  </div>
                ) : (
                  filteredCustomerBalances.map((b) => (
                    <button
                      key={b.customer.id}
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => selectCustomer(b.customer.id)}
                      className={`w-full min-h-[44px] px-3 py-2.5 text-left text-sm flex items-center justify-between gap-3 transition-colors ${
                        b.customer.id === selectedCustomerId ? 'bg-slate-100 font-medium text-slate-900' : 'hover:bg-slate-50 text-slate-700'
                      }`}
                    >
                      <div className="min-w-0">
                        <span className="truncate block font-medium">{b.customer.name}</span>
                        {(b.customer.phone || b.customer.document) && (
                          <span className="text-xs text-slate-500 truncate block">
                            {[b.customer.phone, b.customer.document].filter(Boolean).join(' · ')}
                          </span>
                        )}
                      </div>
                      <span className="text-xs font-mono tabular-nums text-slate-600 shrink-0">
                        A receber: {formatBRL(b.balanceDueCents)}
                      </span>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-5 sm:gap-8 pt-2 md:pt-0">
          <div>
            <span className="block text-xs text-slate-500">Total a Receber</span>
            <span className="text-base sm:text-lg font-bold font-mono tabular-nums text-slate-900">
              {formatBRL(consolidatedTotals.due)}
            </span>
          </div>
          <div>
            <span className="block text-xs text-slate-500">Lucro no Período</span>
            <span className={`text-base sm:text-lg font-bold font-mono tabular-nums ${profitColor}`}>
              {formatBRL(periodProfit.profitCents)}
            </span>
            <span className="block text-[11px] text-slate-500 leading-tight mt-0.5">
              {formatDateBR(effectivePeriodStart).slice(0, 5)}–{formatDateBR(effectivePeriodEnd).slice(0, 5)}
              {periodProfit.marginPercent !== null ? ` · ${periodProfit.marginPercent.toFixed(1).replace('.', ',')}%` : ''}
            </span>
            {periodProfit.uncostedItemsCount > 0 && (
              <span className="block text-[10px] text-amber-700 leading-tight mt-0.5">
                {periodProfit.uncostedItemsCount} {periodProfit.uncostedItemsCount === 1 ? 'item sem custo' : 'itens sem custo'}
              </span>
            )}
          </div>
          <div className="col-span-2 sm:col-span-1">
            <span className="block text-xs text-slate-500">Total em Atraso</span>
            <span className={`text-base sm:text-lg font-bold font-mono tabular-nums ${consolidatedTotals.overdue > 0 ? 'text-red-700' : 'text-slate-500'}`}>
              {formatBRL(consolidatedTotals.overdue)}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
