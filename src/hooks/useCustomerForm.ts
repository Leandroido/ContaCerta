import React, { useCallback, useMemo, useState } from 'react';
import { usePersistOnHide } from '@/src/hooks/usePersistOnHide';
import { centsToInputString, parseBRLToCents } from '@/src/utils/ledger';
import type { Customer, CustomerInput } from '@/src/types/ledger';

export interface CustomerFormValues {
  name: string;
  phone: string;
  document: string;
  address: string;
  creditLimitText: string;
  notes: string;
}

interface PersistedCustomerFormState {
  modalOpen: boolean;
  editingCustomer: Customer | null;
  form: CustomerFormValues;
}

const EMPTY_CUSTOMER_FORM: CustomerFormValues = {
  name: '',
  phone: '',
  document: '',
  address: '',
  creditLimitText: '',
  notes: '',
};

interface UseCustomerFormOptions {
  persistKey?: string;
  onCreateCustomer: (input: CustomerInput) => Promise<string>;
  onUpdateCustomer?: (customerId: string, input: CustomerInput) => Promise<void>;
  onSaved?: (savedName: string) => void;
}

/**
 * Gerencia o estado e a validação do modal de criação/edição de clientes.
 */
export function useCustomerForm({
  persistKey = 'contacerta:form:customer',
  onCreateCustomer,
  onUpdateCustomer,
  onSaved,
}: UseCustomerFormOptions) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [form, setForm] = useState<CustomerFormValues>(EMPTY_CUSTOMER_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const persistedState = useMemo<PersistedCustomerFormState>(
    () => ({ modalOpen, editingCustomer, form }),
    [modalOpen, editingCustomer, form]
  );

  const restoreState = useCallback((saved: PersistedCustomerFormState) => {
    if (!saved || typeof saved !== 'object') return;
    if (saved.modalOpen) {
      setModalOpen(true);
      setEditingCustomer(saved.editingCustomer ?? null);
      if (saved.form) setForm(saved.form);
    }
  }, []);

  const { clearPersisted } = usePersistOnHide(persistKey, persistedState, restoreState);

  function openCreateModal(prefillName = '') {
    setEditingCustomer(null);
    setForm({
      ...EMPTY_CUSTOMER_FORM,
      name: prefillName.trim(),
    });
    setFormError(null);
    setModalOpen(true);
  }

  function openEditModal(customer: Customer) {
    setEditingCustomer(customer);
    setForm({
      name: customer.name,
      phone: customer.phone,
      document: customer.document,
      address: customer.address,
      creditLimitText: customer.creditLimitCents > 0 ? centsToInputString(customer.creditLimitCents) : '',
      notes: customer.notes,
    });
    setFormError(null);
    setModalOpen(true);
  }

  function closeModal() {
    clearPersisted();
    setModalOpen(false);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    let creditLimitCents = 0;
    if (form.creditLimitText.trim()) {
      const parsed = parseBRLToCents(form.creditLimitText);
      if (parsed === null) {
        setFormError('Informe um limite de crédito válido (ex.: 500,00) ou deixe em branco.');
        return;
      }
      creditLimitCents = parsed;
    }

    const payload: CustomerInput = {
      name: form.name,
      phone: form.phone,
      document: form.document,
      address: form.address,
      creditLimitCents,
      notes: form.notes,
    };

    setSubmitting(true);
    try {
      if (editingCustomer && onUpdateCustomer) {
        await onUpdateCustomer(editingCustomer.id, payload);
      } else {
        await onCreateCustomer(payload);
      }
      clearPersisted();
      setModalOpen(false);
      onSaved?.(form.name.trim());
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Erro ao salvar cliente.');
    } finally {
      setSubmitting(false);
    }
  }

  return {
    modalOpen,
    editingCustomer,
    form,
    setForm,
    submitting,
    formError,
    openCreateModal,
    openEditModal,
    closeModal,
    handleSubmit,
  };
}
