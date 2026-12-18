/**
 * Gerencia o subformulário inline de cadastro rápido de cliente dentro do modal de venda.
 */
import { useEffect, useRef, useState } from 'react';
import type { CustomerBalanceSummary, CustomerInput } from '@/src/types/ledger';
import { parseBRLToCents } from '@/src/utils/ledger';
import { buildSyntheticCustomerSummary } from '@/src/utils/saleModalDrafts';

export function useSaleInlineCustomer(opts: {
  onCreateCustomer?: (input: CustomerInput) => Promise<string>;
  selectedSummary: CustomerBalanceSummary | null;
  customerQuery: string;
  onCloseDropdown: () => void;
  onFocusCustomerInput: () => void;
  onCustomerCreated: (summary: CustomerBalanceSummary) => void;
  onSuccessMessage: (msg: string) => void;
}) {
  const [showNewCustomerForm, setShowNewCustomerForm] = useState(false);
  const [newCustomerName, setNewCustomerName] = useState('');
  const [newCustomerPhone, setNewCustomerPhone] = useState('');
  const [newCustomerDocument, setNewCustomerDocument] = useState('');
  const [newCustomerCreditLimitText, setNewCustomerCreditLimitText] = useState('');
  const [newCustomerError, setNewCustomerError] = useState<string | null>(null);
  const [savingNewCustomer, setSavingNewCustomer] = useState(false);
  const newCustomerNameRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!showNewCustomerForm) return;
    const frame = requestAnimationFrame(() => newCustomerNameRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [showNewCustomerForm]);

  function openNewCustomerForm(prefillName?: string) {
    const candidateName = prefillName ?? (opts.selectedSummary ? '' : opts.customerQuery.trim());
    setNewCustomerName(candidateName);
    setNewCustomerPhone('');
    setNewCustomerDocument('');
    setNewCustomerCreditLimitText('');
    setNewCustomerError(null);
    opts.onCloseDropdown();
    setShowNewCustomerForm(true);
  }

  function cancelNewCustomerForm() {
    setShowNewCustomerForm(false);
    opts.onFocusCustomerInput();
  }

  async function handleSaveNewCustomer() {
    if (!opts.onCreateCustomer) return;
    setNewCustomerError(null);

    let creditLimitCents = 0;
    if (newCustomerCreditLimitText.trim()) {
      const parsed = parseBRLToCents(newCustomerCreditLimitText);
      if (parsed === null) {
        setNewCustomerError('Informe um limite de crédito válido (ex.: 500,00) ou deixe em branco.');
        return;
      }
      creditLimitCents = parsed;
    }

    const payload: CustomerInput = {
      name: newCustomerName.trim(),
      phone: newCustomerPhone.trim(),
      document: newCustomerDocument.trim(),
      address: '',
      creditLimitCents,
      notes: '',
    };

    setSavingNewCustomer(true);
    try {
      const newId = await opts.onCreateCustomer(payload);
      const syntheticSummary = buildSyntheticCustomerSummary(newId, payload);
      opts.onCustomerCreated(syntheticSummary);
      setShowNewCustomerForm(false);
      opts.onSuccessMessage(`Cliente "${payload.name}" cadastrado e selecionado.`);
    } catch (err) {
      setNewCustomerError(err instanceof Error ? err.message : 'Erro ao cadastrar cliente.');
    } finally {
      setSavingNewCustomer(false);
    }
  }

  return {
    showNewCustomerForm,
    setShowNewCustomerForm,
    newCustomerName,
    setNewCustomerName,
    newCustomerPhone,
    setNewCustomerPhone,
    newCustomerDocument,
    setNewCustomerDocument,
    newCustomerCreditLimitText,
    setNewCustomerCreditLimitText,
    newCustomerError,
    savingNewCustomer,
    newCustomerNameRef,
    openNewCustomerForm,
    cancelNewCustomerForm,
    handleSaveNewCustomer,
  };
}
