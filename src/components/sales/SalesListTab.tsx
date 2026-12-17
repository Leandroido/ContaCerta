import { Ban, Pencil, Trash2, X } from 'lucide-react';
import { formatBRL, formatDateBR } from '@/src/utils/ledger';
import type { Sale } from '@/src/types/ledger';

interface SalesListTabProps {
  loading: boolean;
  canEdit: boolean;
  salesStartDate: string;
  setSalesStartDate: (val: string) => void;
  salesEndDate: string;
  setSalesEndDate: (val: string) => void;
  filteredSales: Sale[];
  filteredSalesTotals: {
    activeCount: number;
    totalCents: number;
  };
  confirmDeleteSaleId: string | null;
  setConfirmDeleteSaleId: (id: string | null) => void;
  onEditSale: (saleId: string) => void;
  onCancelSale: (saleId: string) => Promise<void>;
  onDeleteSale: (saleId: string) => Promise<void>;
}

/**
 * Aba de Vendas registradas, com filtro por período, totais e ações de edição/cancelamento/exclusão.
 */
export function SalesListTab({
  loading,
  canEdit,
  salesStartDate,
  setSalesStartDate,
  salesEndDate,
  setSalesEndDate,
  filteredSales,
  filteredSalesTotals,
  confirmDeleteSaleId,
  setConfirmDeleteSaleId,
  onEditSale,
  onCancelSale,
  onDeleteSale,
}: SalesListTabProps) {
  return (
    <>
      <div className="bg-white border border-slate-200 rounded-xl px-4 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-end gap-2.5">
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">De</label>
            <input
              type="date"
              value={salesStartDate}
              onChange={(e) => setSalesStartDate(e.target.value)}
              className="min-h-[42px] sm:min-h-0 px-2.5 py-1.5 text-sm sm:text-xs font-mono bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">Até</label>
            <input
              type="date"
              value={salesEndDate}
              onChange={(e) => setSalesEndDate(e.target.value)}
              className="min-h-[42px] sm:min-h-0 px-2.5 py-1.5 text-sm sm:text-xs font-mono bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>
          {(salesStartDate || salesEndDate) && (
            <button
              type="button"
              onClick={() => {
                setSalesStartDate('');
                setSalesEndDate('');
              }}
              className="min-h-[42px] sm:min-h-0 inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg"
            >
              <X className="w-3.5 h-3.5" />
              Limpar período
            </button>
          )}
        </div>

        <div className="flex items-baseline justify-between lg:justify-end gap-3 border-t lg:border-t-0 pt-2.5 lg:pt-0 border-slate-100">
          <span className="text-xs text-slate-500">
            Total de vendas ({filteredSalesTotals.activeCount}{' '}
            {filteredSalesTotals.activeCount === 1 ? 'venda' : 'vendas'}):
          </span>
          <span className="text-base font-bold font-mono tabular-nums text-slate-900">
            {formatBRL(filteredSalesTotals.totalCents)}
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
        ) : filteredSales.length === 0 ? (
          <div className="py-12 px-6 text-center text-sm text-slate-500">Nenhuma venda encontrada.</div>
        ) : (
          <>
            <div className="md:hidden divide-y divide-slate-100">
              {filteredSales.map((sale) => (
                <div key={sale.id} className={`p-4 space-y-2.5 ${sale.status === 'cancelled' ? 'opacity-60' : ''}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900 truncate">{sale.customerNameSnapshot}</p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {sale.itemCount} {sale.itemCount === 1 ? 'item' : 'itens'} ·{' '}
                        {sale.status === 'cancelled' ? 'Cancelada' : 'Ativa'}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="text-base font-mono tabular-nums font-semibold text-slate-900">
                        {formatBRL(sale.totalCents)}
                      </span>
                      {(sale.discountCents ?? 0) > 0 && (
                        <span className="block text-[11px] font-mono tabular-nums text-emerald-700">
                          Desc.: -{formatBRL(sale.discountCents!)}
                        </span>
                      )}
                    </div>
                  </div>

                  {sale.notes && <p className="text-xs text-slate-500">{sale.notes}</p>}

                  <div className="flex items-center justify-between text-xs font-mono text-slate-500">
                    <span>Venda: {formatDateBR(sale.saleDate)}</span>
                    <span>Venc.: {formatDateBR(sale.dueDate)}</span>
                  </div>

                  {canEdit &&
                    (confirmDeleteSaleId === sale.id ? (
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => void onDeleteSale(sale.id)}
                          className="flex-1 min-h-[44px] px-3 py-2 text-xs font-medium text-white bg-red-700 rounded-lg"
                        >
                          Confirmar Exclusão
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
                        {sale.status !== 'cancelled' && (
                          <>
                            <button
                              type="button"
                              onClick={() => onEditSale(sale.id)}
                              className="min-h-[44px] px-3 inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              Editar
                            </button>
                            <button
                              type="button"
                              onClick={() => void onCancelSale(sale.id)}
                              aria-label="Cancelar venda"
                              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-amber-700 bg-amber-50 border border-amber-200 rounded-lg"
                            >
                              <Ban className="w-4 h-4" />
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteSaleId(sale.id)}
                          aria-label="Excluir venda"
                          className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-slate-600 bg-white border border-slate-200 rounded-lg"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                </div>
              ))}
            </div>

            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                    <th className="py-2.5 px-4">Data</th>
                    <th className="py-2.5 px-4">Cliente</th>
                    <th className="py-2.5 px-4">Itens / Observação</th>
                    <th className="py-2.5 px-4">Vencimento</th>
                    <th className="py-2.5 px-4">Status</th>
                    <th className="py-2.5 px-4 text-right">Total</th>
                    {canEdit && <th className="py-2.5 px-4 text-right">Ações</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredSales.map((sale) => (
                    <tr
                      key={sale.id}
                      className={`hover:bg-slate-50 transition-colors ${sale.status === 'cancelled' ? 'opacity-50' : ''}`}
                    >
                      <td className="py-2.5 px-4 font-mono text-xs text-slate-500 whitespace-nowrap">
                        {formatDateBR(sale.saleDate)}
                      </td>
                      <td className="py-2.5 px-4 font-medium text-slate-900">{sale.customerNameSnapshot}</td>
                      <td className="py-2.5 px-4 text-slate-600">
                        <div>
                          {sale.itemCount} {sale.itemCount === 1 ? 'item' : 'itens'}
                        </div>
                        {sale.notes && <div className="text-xs text-slate-400 truncate max-w-xs">{sale.notes}</div>}
                      </td>
                      <td className="py-2.5 px-4 font-mono text-xs text-slate-500 whitespace-nowrap">
                        {formatDateBR(sale.dueDate)}
                      </td>
                      <td className="py-2.5 px-4 text-xs font-medium">
                        {sale.status === 'cancelled' ? (
                          <span className="text-slate-500">Cancelada</span>
                        ) : (
                          <span className="text-slate-900">Ativa</span>
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                        <div>{formatBRL(sale.totalCents)}</div>
                        {(sale.discountCents ?? 0) > 0 && (
                          <div className="text-[11px] font-normal text-emerald-700">
                            Desc.: -{formatBRL(sale.discountCents!)}
                          </div>
                        )}
                      </td>
                      {canEdit && (
                        <td className="py-2.5 px-4 text-right">
                          {confirmDeleteSaleId === sale.id ? (
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => void onDeleteSale(sale.id)}
                                className="text-xs font-medium text-red-700 hover:underline"
                              >
                                Excluir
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
                              {sale.status !== 'cancelled' && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => onEditSale(sale.id)}
                                    title="Editar venda"
                                    aria-label="Editar venda"
                                    className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md"
                                  >
                                    <Pencil className="w-4 h-4" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => void onCancelSale(sale.id)}
                                    title="Cancelar venda (mantém histórico sem cobrar)"
                                    aria-label="Cancelar venda"
                                    className="p-1.5 text-slate-500 hover:text-amber-700 hover:bg-amber-50 rounded-md"
                                  >
                                    <Ban className="w-4 h-4" />
                                  </button>
                                </>
                              )}
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteSaleId(sale.id)}
                                title="Excluir registro de venda"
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
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </>
  );
}
