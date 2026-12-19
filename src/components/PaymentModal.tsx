import React from 'react';
import { FormModalShell } from '@/src/components/FormModalShell';
import { usePaymentModalForm } from '@/src/hooks/usePaymentModalForm';
import type {
  CustomerBalanceSummary,
  PaymentInput,
  PaymentMethod,
  WorkspacePaymentMethod,
} from '@/src/types/ledger';
import { BLUEPRINT_LIMITS, formatBRL } from '@/src/utils/ledger';

interface PaymentModalProps {
  open: boolean;
  onClose: () => void;
  balances: CustomerBalanceSummary[];
  paymentMethods?: WorkspacePaymentMethod[];
  initialCustomerId?: string;
  onCreatePayment: (input: PaymentInput) => Promise<void>;
}

/** Modal para registro de pagamentos e baixas parciais ou totais com formas de pagamento dinâmicas do banco. */
export function PaymentModal(props: PaymentModalProps) {
  if (!props.open) return null;
  return <PaymentModalContent {...props} />;
}

function PaymentModalContent(props: PaymentModalProps) {
  const form = usePaymentModalForm({
    open: props.open,
    onClose: props.onClose,
    balances: props.balances,
    paymentMethods: props.paymentMethods ?? [],
    initialCustomerId: props.initialCustomerId,
    onCreatePayment: props.onCreatePayment,
  });

  return (
    <FormModalShell
      title={
        <>
          <span className="md:hidden">Registrar Pagamento</span>
          <span className="hidden md:inline">Registrar Pagamento / Baixa</span>
        </>
      }
      subtitle="Abata um valor parcial ou quite o saldo devedor do cliente."
      subtitleClassName="hidden md:block text-xs text-slate-500 mt-0.5"
      maxWidthClassName="max-w-md"
      onCancel={form.handleClose}
      cancelDisabled={form.submitting}
    >
      {form.error && (
        <div className="p-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg">{form.error}</div>
      )}

      <form onSubmit={form.handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Cliente *</label>
          <select
            required
            value={form.customerId}
            onChange={(e) => form.handleCustomerChange(e.target.value)}
            className="w-full px-3 py-2.5 sm:py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
          >
            <option value="">Selecione um cliente...</option>
            {props.balances.map((b) => (
              <option key={b.customer.id} value={b.customer.id}>
                {b.customer.name} — Saldo: {formatBRL(b.balanceDueCents)}
              </option>
            ))}
          </select>
          {form.selectedSummary && (
            <p className="text-xs text-slate-500 mt-1">
              Saldo devedor atual:{' '}
              <span className="font-mono font-semibold text-slate-900">
                {formatBRL(form.selectedSummary.balanceDueCents)}
              </span>
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Valor recebido (R$) *</label>
            <input
              type="text"
              inputMode="decimal"
              required
              value={form.amountText}
              onChange={(e) => form.setAmountText(e.target.value)}
              placeholder="Ex.: 100,00"
              className="w-full px-3 py-2.5 sm:py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Data do pagamento *</label>
            <input
              type="date"
              required
              value={form.paymentDate}
              onChange={(e) => form.setPaymentDate(e.target.value)}
              className="w-full px-3 py-2.5 sm:py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Forma de pagamento *</label>
          <select
            value={form.method}
            onChange={(e) => form.setMethod(e.target.value as PaymentMethod)}
            className="w-full px-3 py-2.5 sm:py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
          >
            {form.paymentMethodOptions.map((option) => (
              <option key={option.code} value={option.code}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Observações</label>
          <input
            type="text"
            maxLength={BLUEPRINT_LIMITS.PAYMENT_NOTES_MAX}
            value={form.notes}
            onChange={(e) => form.setNotes(e.target.value)}
            placeholder="Ex.: Abatimento parcial via Pix"
            className="w-full px-3 py-2.5 sm:py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2.5 sm:gap-3 pt-2">
          <button
            type="submit"
            disabled={form.submitting}
            className="min-h-[44px] px-4 py-2 text-sm font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors disabled:opacity-60"
          >
            {form.submitting ? 'Salvando...' : 'Confirmar Recebimento'}
          </button>
        </div>
      </form>
    </FormModalShell>
  );
}
