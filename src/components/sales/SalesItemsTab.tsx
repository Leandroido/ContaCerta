import { AlertCircle, Pencil, Plus, Trash2, X } from 'lucide-react';
import { formatBRL, formatDateBR } from '@/src/utils/ledger';
import { formatQuantityBR } from '@/src/utils/salesAnalytics';
import type { CustomerBalanceSummary, SaleItem } from '@/src/types/ledger';

interface SalesItemsTabProps {
  loading: boolean;
  canEdit: boolean;
  selectedCustomerId: string;
  itemsStartDate: string;
  setItemsStartDate: (val: string) => void;
  itemsEndDate: string;
  setItemsEndDate: (val: string) => void;
  selectedItemFilter: string;
  setSelectedItemFilter: (val: string) => void;
  distinctProductNames: string[];
  filteredItems: SaleItem[];
  filteredItemsTotals: {
    totalQuantity: number;
    totalCents: number;
    distinctUnits: string[];
  };
  customerMap: Map<string, CustomerBalanceSummary>;
  todayIso: string;
  confirmDeleteSaleId: string | null;
  setConfirmDeleteSaleId: (id: string | null) => void;
  onSelectCustomer: (customerId: string) => void;
  onNewSale: (customerId?: string) => void;
  onEditSale: (saleId: string) => void;
  onDeleteSale: (saleId: string) => Promise<void>;
}

/**
 * Aba de Itens Vendidos da tela de Vendas, com filtros por período/produto e exibição responsiva.
 */
export function SalesItemsTab({
  loading,
  canEdit,
  selectedCustomerId,
  itemsStartDate,
  setItemsStartDate,
  itemsEndDate,
  setItemsEndDate,
  selectedItemFilter,
  setSelectedItemFilter,
  distinctProductNames,
  filteredItems,
  filteredItemsTotals,
  customerMap,
  todayIso,
  confirmDeleteSaleId,
  setConfirmDeleteSaleId,
  onSelectCustomer,
  onNewSale,
  onEditSale,
  onDeleteSale,
}: SalesItemsTabProps) {
  return (
    <>
      <div className="bg-white border border-slate-200 rounded-xl px-4 py-3.5 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex flex-wrap items-end gap-2.5">
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">De</label>
            <input
              type="date"
              value={itemsStartDate}
              onChange={(e) => setItemsStartDate(e.target.value)}
              className="min-h-[42px] sm:min-h-0 px-2.5 py-1.5 text-sm sm:text-xs font-mono bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">Até</label>
            <input
              type="date"
              value={itemsEndDate}
              onChange={(e) => setItemsEndDate(e.target.value)}
              className="min-h-[42px] sm:min-h-0 px-2.5 py-1.5 text-sm sm:text-xs font-mono bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>
          <div className="min-w-[180px] flex-1 sm:flex-initial">
            <label className="block text-[11px] font-medium text-slate-500 mb-1">Item / Produto</label>
            <select
              value={selectedItemFilter}
              onChange={(e) => setSelectedItemFilter(e.target.value)}
              className="w-full min-h-[42px] sm:min-h-0 px-2.5 py-1.5 text-sm sm:text-xs bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
            >
              <option value="all">Todos os itens ({distinctProductNames.length})</option>
              {distinctProductNames.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </div>
          {(itemsStartDate || itemsEndDate || selectedItemFilter !== 'all') && (
            <button
              type="button"
              onClick={() => {
                setItemsStartDate('');
                setItemsEndDate('');
                setSelectedItemFilter('all');
              }}
              className="min-h-[42px] sm:min-h-0 inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg"
            >
              <X className="w-3.5 h-3.5" />
              Limpar filtros
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-baseline justify-between xl:justify-end gap-x-3 gap-y-1 border-t xl:border-t-0 pt-2.5 xl:pt-0 border-slate-100">
          <span className="text-xs text-slate-500">Total de itens vendidos:</span>
          <span className="text-sm font-bold font-mono tabular-nums text-slate-900">
            {formatQuantityBR(filteredItemsTotals.totalQuantity)}{' '}
            {filteredItemsTotals.distinctUnits.length === 1
              ? filteredItemsTotals.distinctUnits[0]
              : filteredItemsTotals.totalQuantity === 1
                ? 'item'
                : 'itens'}
          </span>
          <span className="text-slate-300" aria-hidden="true">
            ·
          </span>
          <span className="text-base font-bold font-mono tabular-nums text-slate-900">
            {formatBRL(filteredItemsTotals.totalCents)}
          </span>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {loading ? (
          <div className="divide-y divide-slate-100">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-12 px-4 flex items-center justify-between animate-pulse">
                <div className="h-4 w-56 bg-slate-100 rounded" />
                <div className="h-4 w-28 bg-slate-100 rounded" />
              </div>
            ))}
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="py-14 px-6 text-center space-y-3">
            <p className="text-base font-medium text-slate-900">Nenhum item vendido registrado</p>
            <p className="text-sm text-slate-500 max-w-md mx-auto">
              Registre uma venda a prazo para acompanhar cada produto entregue e o valor pendente por cliente.
            </p>
            {canEdit && (
              <button
                type="button"
                onClick={() => onNewSale(selectedCustomerId !== 'all' ? selectedCustomerId : undefined)}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg"
              >
                <Plus className="w-4 h-4" />
                Registrar Venda a Prazo
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="md:hidden divide-y divide-slate-100">
              {filteredItems.map((item) => {
                const custSummary = customerMap.get(item.customerId);
                const isPastDue = item.dueDate < todayIso && (custSummary?.balanceDueCents ?? 0) > 0;
                const confirmKey = `item-${item.id}`;
                return (
                  <div key={item.id} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900 truncate">{item.productNameSnapshot}</p>
                        <button
                          type="button"
                          onClick={() => onSelectCustomer(item.customerId)}
                          className="text-xs font-medium text-slate-700 hover:underline text-left mt-0.5 truncate max-w-full block"
                        >
                          {custSummary?.customer.name ?? 'Cliente'}
                        </button>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="text-base font-mono tabular-nums font-semibold text-slate-900">
                          {formatBRL(item.subtotalCents)}
                        </span>
                        <span className="block text-[11px] font-mono tabular-nums text-slate-500">
                          {item.quantity} {item.unitSnapshot} × {formatBRL(item.unitPriceCents)}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                      <span>Venda: {formatDateBR(item.saleDate)}</span>
                      <span className={isPastDue ? 'text-red-700 font-medium inline-flex items-center gap-1' : ''}>
                        {isPastDue && <AlertCircle className="w-3.5 h-3.5 shrink-0" />}
                        Venc.: {formatDateBR(item.dueDate)}
                      </span>
                    </div>

                    {canEdit &&
                      (confirmDeleteSaleId === confirmKey ? (
                        <div className="flex items-center gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => void onDeleteSale(item.saleId)}
                            className="flex-1 min-h-[44px] px-3 py-2 text-xs font-medium text-white bg-red-700 rounded-lg"
                          >
                            Confirmar Exclusão da Venda
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteSaleId(null)}
                            className="min-h-[44px] px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg"
                          >
                            Voltar
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center justify-end gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => onEditSale(item.saleId)}
                            className="min-h-[44px] px-3 inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            Editar venda
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteSaleId(confirmKey)}
                            aria-label="Excluir venda"
                            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-slate-600 bg-white border border-slate-200 rounded-lg"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                  </div>
                );
              })}
            </div>

            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                    <th className="py-2.5 px-4">Data</th>
                    <th className="py-2.5 px-4">Cliente</th>
                    <th className="py-2.5 px-4">Produto Vendido</th>
                    <th className="py-2.5 px-4 text-right">Qtd</th>
                    <th className="py-2.5 px-4 text-right">Unitário</th>
                    <th className="py-2.5 px-4 text-right">Subtotal</th>
                    <th className="py-2.5 px-4">Vencimento</th>
                    {canEdit && <th className="py-2.5 px-4 text-right">Ações</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredItems.map((item) => {
                    const custSummary = customerMap.get(item.customerId);
                    const isPastDue = item.dueDate < todayIso && (custSummary?.balanceDueCents ?? 0) > 0;
                    const confirmKey = `item-${item.id}`;
                    return (
                      <tr key={item.id} className="hover:bg-slate-50 transition-colors">
                        <td className="py-2.5 px-4 font-mono text-xs text-slate-500 whitespace-nowrap">
                          {formatDateBR(item.saleDate)}
                        </td>
                        <td className="py-2.5 px-4">
                          <button
                            type="button"
                            onClick={() => onSelectCustomer(item.customerId)}
                            className="font-medium text-slate-900 hover:underline text-left"
                          >
                            {custSummary?.customer.name ?? 'Cliente'}
                          </button>
                        </td>
                        <td className="py-2.5 px-4 text-slate-800">{item.productNameSnapshot}</td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                          {item.quantity} {item.unitSnapshot}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-600">
                          {formatBRL(item.unitPriceCents)}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums font-medium text-slate-900">
                          {formatBRL(item.subtotalCents)}
                        </td>
                        <td className="py-2.5 px-4 font-mono text-xs whitespace-nowrap">
                          <span className={isPastDue ? 'text-red-700 font-medium inline-flex items-center gap-1' : 'text-slate-500'}>
                            {isPastDue && <AlertCircle className="w-3.5 h-3.5 shrink-0" />}
                            {formatDateBR(item.dueDate)}
                          </span>
                        </td>
                        {canEdit && (
                          <td className="py-2.5 px-4 text-right whitespace-nowrap">
                            {confirmDeleteSaleId === confirmKey ? (
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => void onDeleteSale(item.saleId)}
                                  className="text-xs font-medium text-red-700 hover:underline"
                                >
                                  Excluir venda
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteSaleId(null)}
                                  className="text-xs text-slate-500 hover:text-slate-800"
                                >
                                  Voltar
                                </button>
                              </div>
                            ) : (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => onEditSale(item.saleId)}
                                  title="Editar venda"
                                  aria-label="Editar venda"
                                  className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md"
                                >
                                  <Pencil className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteSaleId(confirmKey)}
                                  title="Excluir venda inteira"
                                  aria-label="Excluir venda"
                                  className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-md"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            )}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </>
  );
}
