/**
 * Funções puras de inicialização e conversão do formulário de clientes.
 */
import type { Customer, CustomerInput } from '@/src/types/ledger';
import { centsToInputString, parseBRLToCents } from '@/src/utils/ledger';

/** Campos editáveis no modal de criação ou edição de clientes. */
export interface CustomerFormValues {
  name: string;
  phone: string;
  document: string;
  address: string;
  creditLimitText: string;
  notes: string;
}

/** Estado inicial limpo para abertura do formulário de novo cliente. */
export const EMPTY_CUSTOMER_FORM: CustomerFormValues = {
  name: '',
  phone: '',
  document: '',
  address: '',
  creditLimitText: '',
  notes: '',
};

/** Converte um registro de cliente existente para os campos de edição do formulário. */
export function buildCustomerFormFromCustomer(customer: Customer): CustomerFormValues {
  return {
    name: customer.name,
    phone: customer.phone,
    document: customer.document,
    address: customer.address,
    creditLimitText:
      customer.creditLimitCents > 0 ? centsToInputString(customer.creditLimitCents) : '',
    notes: customer.notes,
  };
}

/**
 * Valida o limite de crédito digitado e gera o payload `CustomerInput` para persistência.
 */
export function buildCustomerPayloadFromForm(
  form: CustomerFormValues
): { payload: CustomerInput } | { error: string } {
  let creditLimitCents = 0;
  if (form.creditLimitText.trim()) {
    const parsed = parseBRLToCents(form.creditLimitText);
    if (parsed === null) {
      return {
        error: 'Informe um limite de crédito válido (ex.: 500,00) ou deixe em branco.',
      };
    }
    creditLimitCents = parsed;
  }

  return {
    payload: {
      name: form.name,
      phone: form.phone,
      document: form.document,
      address: form.address,
      creditLimitCents,
      notes: form.notes,
    },
  };
}
