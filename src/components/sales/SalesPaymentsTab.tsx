import { Trash2 } from 'lucide-react';
import { formatBRL, formatDateBR, getPaymentMethodLabel } from '@/src/utils/ledger';
import type { CustomerBalanceSummary, Payment, WorkspacePaymentMethod } from '@/src/types/ledger';

interface SalesPaymentsTabProps {
  loading: boolean;
  canEdit: boolean;
  filteredPayments: Payment[];
  customerMap: Map<string, CustomerBalanceSummary>;
  paymentMethods: WorkspacePaymentMethod[];
  confirmDeletePaymentId: string | null;
  setConfirmDeletePaymentId: (id: string | null) => void;
  onDeletePayment: (paymentId: string) => Promise<void>;
}

/**
 * Aba de Pagamentos recebidos da tela de Vendas, com estorno e visualização responsiva.
 */
export function SalesPaymentsTab({
  loading,
  canEdit,
  filteredPayments,
  customerMap,
  paymentMethods,
  confirmDeletePaymentId,
  setConfirmDeletePaymentId,
  onDeletePayment,
}: SalesPaymentsTabProps) {
  return (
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
      ) : filteredPayments.length === 0 ? (
        <div className="py-12 px-6 text-center text-sm text-slate-500">Nenhum pagamento registrado.</div>
      ) : (
        <>
          <div className="md:hidden divide-y divide-slate-100">
            {filteredPayments.map((payment) => {
              const custName = customerMap.get(payment.customerId)?.customer.name ?? 'Cliente';
              return (
                <div key={payment.id} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900 truncate">{custName}</p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {formatDateBR(payment.paymentDate)} · {getPaymentMethodLabel(payment.method, paymentMethods)}
                      </p>
                    </div>
                    <span className="text-base font-mono tabular-nums font-semibold text-emerald-700 shrink-0">
                      {formatBRL(payment.amountCents)}
                    </span>
                  </div>
                  {payment.notes && <p className="text-xs text-slate-500">{payment.notes}</p>}
                  {canEdit &&
                    (confirmDeletePaymentId === payment.id ? (
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => void onDeletePayment(payment.id)}
                          className="flex-1 min-h-[44px] px-3 py-2 text-xs font-medium text-white bg-red-700 rounded-lg"
                        >
                          Confirmar Estorno
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeletePaymentId(null)}
                          className="min-h-[44px] px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg"
                        >
                          Voltar
                        </button>
                      </div>
                    ) : (
                      <div className="flex justify-end pt-1">
                        <button
                          type="button"
                          onClick={() => setConfirmDeletePaymentId(payment.id)}
                          className="min-h-[44px] px-3 inline-flex items-center gap-1.5 text-xs font-medium text-red-700 bg-white border border-slate-200 rounded-lg"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Estornar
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
                  <th className="py-2.5 px-4">Forma</th>
                  <th className="py-2.5 px-4">Observação</th>
                  <th className="py-2.5 px-4 text-right">Valor</th>
                  {canEdit && <th className="py-2.5 px-4 text-right">Ações</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredPayments.map((payment) => {
                  const custName = customerMap.get(payment.customerId)?.customer.name ?? 'Cliente';
                  return (
                    <tr key={payment.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-2.5 px-4 font-mono text-xs text-slate-500 whitespace-nowrap">
                        {formatDateBR(payment.paymentDate)}
                      </td>
                      <td className="py-2.5 px-4 font-medium text-slate-900">{custName}</td>
                      <td className="py-2.5 px-4 text-slate-700">
                        {getPaymentMethodLabel(payment.method, paymentMethods)}
                      </td>
                      <td className="py-2.5 px-4 text-slate-500">{payment.notes || '—'}</td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-emerald-700">
                        {formatBRL(payment.amountCents)}
                      </td>
                      {canEdit && (
                        <td className="py-2.5 px-4 text-right">
                          {confirmDeletePaymentId === payment.id ? (
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => void onDeletePayment(payment.id)}
                                className="text-xs font-medium text-red-700 hover:underline"
                              >
                                Excluir
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeletePaymentId(null)}
                                className="text-xs text-slate-500 hover:text-slate-800"
                              >
                                Voltar
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeletePaymentId(payment.id)}
                              title="Estornar / excluir pagamento"
                              className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-md"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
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
  );
}
