import React, { useCallback, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { usePersistOnHide } from '@/src/hooks/usePersistOnHide';
import {
  BLUEPRINT_LIMITS,
  centsToInputString,
  formatBRL,
  getTodayISODate,
  mergePaymentMethodOptions,
  parseBRLToCents,
} from '@/src/utils/ledger';
import type {
  CustomerBalanceSummary,
  PaymentInput,
  PaymentMethod,
  WorkspacePaymentMethod,
} from '@/src/types/ledger';

interface PaymentModalProps {
  open: boolean;
  onClose: () => void;
  balances: CustomerBalanceSummary[];
  paymentMethods?: WorkspacePaymentMethod[];
  initialCustomerId?: string;
  onCreatePayment: (input: PaymentInput) => Promise<void>;
}

interface PersistedPaymentFormState {
  customerId: string;
  amountText: string;
  paymentDate: string;
  method: PaymentMethod;
  notes: string;
}

/** Modal para registro de pagamentos e baixas parciais ou totais com formas de pagamento dinâmicas do banco. */
export function PaymentModal(props: PaymentModalProps) {
  if (!props.open) return null;
  return <PaymentModalContent {...props} />;
}

function PaymentModalContent({
  open,
  onClose,
  balances,
  paymentMethods = [],
  initialCustomerId,
  onCreatePayment,
}: PaymentModalProps) {
  const paymentMethodOptions = useMemo(() => mergePaymentMethodOptions(paymentMethods), [paymentMethods]);
  const defaultMethod: PaymentMethod =
    paymentMethodOptions.find((m) => m.code === 'pix')?.code ?? paymentMethodOptions[0]?.code ?? 'pix';

  const defaultCust = initialCustomerId || balances.find((b) => b.balanceDueCents > 0)?.customer.id || balances[0]?.customer.id || '';
  const defaultSummary = balances.find((b) => b.customer.id === defaultCust);

  const [customerId, setCustomerId] = useState(defaultCust);
  const [amountText, setAmountText] = useState(
    defaultSummary && defaultSummary.balanceDueCents > 0 ? centsToInputString(defaultSummary.balanceDueCents) : ''
  );
  const [paymentDate, setPaymentDate] = useState(getTodayISODate());
  const [method, setMethod] = useState<PaymentMethod>(defaultMethod);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const persistedState = useMemo<PersistedPaymentFormState>(
    () => ({ customerId, amountText, paymentDate, method, notes }),
    [customerId, amountText, paymentDate, method, notes]
  );

  const restoreState = useCallback((saved: PersistedPaymentFormState) => {
    if (!saved || typeof saved !== 'object') return;
    if (typeof saved.customerId === 'string') setCustomerId(saved.customerId);
    if (typeof saved.amountText === 'string') setAmountText(saved.amountText);
    if (typeof saved.paymentDate === 'string') setPaymentDate(saved.paymentDate);
    if (typeof saved.method === 'string') setMethod(saved.method);
    if (typeof saved.notes === 'string') setNotes(saved.notes);
  }, []);

  const { clearPersisted } = usePersistOnHide('contacerta:form:payment', persistedState, restoreState, {
    enabled: open,
  });

  function handleClose() {
    clearPersisted();
    onClose();
  }

  const selectedSummary = balances.find((b) => b.customer.id === customerId);

  function handleCustomerChange(nextId: string) {
    setCustomerId(nextId);
    const nextSummary = balances.find((b) => b.customer.id === nextId);
    if (nextSummary && nextSummary.balanceDueCents > 0) {
      setAmountText(centsToInputString(nextSummary.balanceDueCents));
    } else {
      setAmountText('');
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const amountCents = parseBRLToCents(amountText);
    if (amountCents === null || amountCents <= 0) {
      setError('Informe um valor recebido válido maior que zero.');
      return;
    }

    setSubmitting(true);
    try {
      await onCreatePayment({
        customerId,
        amountCents,
        paymentDate,
        method,
        notes,
      });
      clearPersisted();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao registrar pagamento.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/50">
      <div className="bg-white border border-slate-200 rounded-t-2xl sm:rounded-xl w-full max-w-md p-5 sm:p-6 space-y-4 sm:space-y-5 max-h-[92dvh] overflow-y-auto pb-safe">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              <span className="md:hidden">Registrar Pagamento</span>
              <span className="hidden md:inline">Registrar Pagamento / Baixa</span>
            </h2>
            <p className="hidden md:block text-xs text-slate-500 mt-0.5">
              Abata um valor parcial ou quite o saldo devedor do cliente.
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Fechar janela"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center -mr-2 -mt-1 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="p-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg">{error}</div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Cliente *</label>
            <select
              required
              value={customerId}
              onChange={(e) => handleCustomerChange(e.target.value)}
              className="w-full px-3 py-2.5 sm:py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
            >
              <option value="">Selecione um cliente...</option>
              {balances.map((b) => (
                <option key={b.customer.id} value={b.customer.id}>
                  {b.customer.name} — Saldo: {formatBRL(b.balanceDueCents)}
                </option>
              ))}
            </select>
            {selectedSummary && (
              <p className="text-xs text-slate-500 mt-1">
                Saldo devedor atual:{' '}
                <span className="font-mono font-semibold text-slate-900">
                  {formatBRL(selectedSummary.balanceDueCents)}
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
                value={amountText}
                onChange={(e) => setAmountText(e.target.value)}
                placeholder="Ex.: 100,00"
                className="w-full px-3 py-2.5 sm:py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Data do pagamento *</label>
              <input
                type="date"
                required
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
                className="w-full px-3 py-2.5 sm:py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Forma de pagamento *</label>
            <select
              value={method}
              onChange={(e) => setMethod(e.target.value as PaymentMethod)}
              className="w-full px-3 py-2.5 sm:py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
            >
              {paymentMethodOptions.map((option) => (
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
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ex.: Abatimento parcial via Pix"
              className="w-full px-3 py-2.5 sm:py-2 text-base sm:text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>

          <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 sm:gap-3 pt-2">
            <button
              type="button"
              onClick={handleClose}
              className="min-h-[44px] px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[44px] px-4 py-2 text-sm font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors disabled:opacity-60"
            >
              {submitting ? 'Salvando...' : 'Confirmar Recebimento'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
