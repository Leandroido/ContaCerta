import React from 'react';
import { Trash2 } from 'lucide-react';
import { formatBRL, formatDateBR, getPaymentMethodLabel } from '@/src/utils/ledger';
import type { Payment, WorkspacePaymentMethod } from '@/src/types/ledger';

interface SalesPaymentMobileCardProps {
  payment: Payment;
  customerName: string;
  paymentMethods: WorkspacePaymentMethod[];
  canEdit: boolean;
  isConfirmingDelete: boolean;
  onRequestDelete: (id: string) => void;
  onCancelDelete: () => void;
  onConfirmDelete: (id: string) => Promise<void>;
}

/**
 * Cartão mobile de um pagamento recebido com ação de estorno em duas etapas.
 */
export function SalesPaymentMobileCard({
  payment,
  customerName,
  paymentMethods,
  canEdit,
  isConfirmingDelete,
  onRequestDelete,
  onCancelDelete,
  onConfirmDelete,
}: SalesPaymentMobileCardProps) {
  return (
    <div className="p-4 space-y-2.5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold text-slate-900 truncate">{customerName}</p>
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
        (isConfirmingDelete ? (
          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => void onConfirmDelete(payment.id)}
              className="flex-1 min-h-[44px] px-3 py-2 text-xs font-medium text-white bg-red-700 rounded-lg"
            >
              Confirmar Estorno
            </button>
            <button
              type="button"
              onClick={onCancelDelete}
              className="min-h-[44px] px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg"
            >
              Voltar
            </button>
          </div>
        ) : (
          <div className="flex justify-end pt-1">
            <button
              type="button"
              onClick={() => onRequestDelete(payment.id)}
              className="min-h-[44px] px-3 inline-flex items-center gap-1.5 text-xs font-medium text-red-700 bg-white border border-slate-200 rounded-lg"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Estornar
            </button>
          </div>
        ))}
    </div>
  );
}
