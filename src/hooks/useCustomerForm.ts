import React, { useCallback, useMemo, useState } from 'react';
import { usePersistOnHide } from '@/src/hooks/usePersistOnHide';
import type { Customer, CustomerInput } from '@/src/types/ledger';
import {
  buildCustomerFormFromCustomer,
  buildCustomerPayloadFromForm,
  EMPTY_CUSTOMER_FORM,
  type CustomerFormValues,
} from '@/src/utils/customerFormHelpers';

export type { CustomerFormValues };

interface PersistedCustomerFormState {
  modalOpen: boolean;
  editingCustomer: Customer | null;
  form: CustomerFormValues;
}

interface UseCustomerFormOptions {
  persistKey?: string;
  onCreateCustomer: (input: CustomerInput) => Promise<string>;
  onUpdateCustomer?: (customerId: string, input: CustomerInput) => Promise<void>;
  onSaved?: (savedName: string) => void;
}

/**
 * Gerencia o estado, persistência em segundo plano e validação do modal de criação/edição de clientes.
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
    setForm({ ...EMPTY_CUSTOMER_FORM, name: prefillName.trim() });
    setFormError(null);
    setModalOpen(true);
  }

  function openEditModal(customer: Customer) {
    setEditingCustomer(customer);
    setForm(buildCustomerFormFromCustomer(customer));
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

    const built = buildCustomerPayloadFromForm(form);
    if ('error' in built) {
      setFormError(built.error);
      return;
    }

    setSubmitting(true);
    try {
      if (editingCustomer && onUpdateCustomer) {
        await onUpdateCustomer(editingCustomer.id, built.payload);
      } else {
        await onCreateCustomer(built.payload);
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
