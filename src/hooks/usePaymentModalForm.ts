import React, { useCallback, useMemo, useState } from 'react';
import { usePersistOnHide } from '@/src/hooks/usePersistOnHide';
import type { CustomerBalanceSummary, PaymentInput, PaymentMethod, WorkspacePaymentMethod } from '@/src/types/ledger';
import { centsToInputString, getTodayISODate, mergePaymentMethodOptions, parseBRLToCents } from '@/src/utils/ledger';

interface PersistedPaymentFormState {
  customerId: string;
  amountText: string;
  paymentDate: string;
  method: PaymentMethod;
  notes: string;
}

interface UsePaymentModalFormOptions {
  open: boolean;
  onClose: () => void;
  balances: CustomerBalanceSummary[];
  paymentMethods: WorkspacePaymentMethod[];
  initialCustomerId?: string;
  onCreatePayment: (input: PaymentInput) => Promise<void>;
}

/**
 * Gerencia estado, preenchimento automático de saldo devedor, persistência em segundo plano
 * e envio do formulário de pagamento/baixa de cliente.
 */
export function usePaymentModalForm({
  open,
  onClose,
  balances,
  paymentMethods,
  initialCustomerId,
  onCreatePayment,
}: UsePaymentModalFormOptions) {
  const paymentMethodOptions = useMemo(() => mergePaymentMethodOptions(paymentMethods), [paymentMethods]);
  const defaultMethod: PaymentMethod =
    paymentMethodOptions.find((m) => m.code === 'pix')?.code ?? paymentMethodOptions[0]?.code ?? 'pix';
  const defaultCust =
    initialCustomerId || balances.find((b) => b.balanceDueCents > 0)?.customer.id || balances[0]?.customer.id || '';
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

  const selectedSummary = balances.find((b) => b.customer.id === customerId);

  function handleClose() {
    clearPersisted();
    onClose();
  }

  function handleCustomerChange(nextId: string) {
    setCustomerId(nextId);
    const nextSummary = balances.find((b) => b.customer.id === nextId);
    setAmountText(
      nextSummary && nextSummary.balanceDueCents > 0 ? centsToInputString(nextSummary.balanceDueCents) : ''
    );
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
      await onCreatePayment({ customerId, amountCents, paymentDate, method, notes });
      clearPersisted();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao registrar pagamento.');
    } finally {
      setSubmitting(false);
    }
  }

  return {
    paymentMethodOptions, customerId, amountText, setAmountText, paymentDate, setPaymentDate,
    method, setMethod, notes, setNotes, submitting, error, selectedSummary,
    handleClose, handleCustomerChange, handleSubmit,
  };
}
