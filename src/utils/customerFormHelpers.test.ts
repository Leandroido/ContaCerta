import { describe, expect, it } from 'vitest';
import type { Customer } from '@/src/types/ledger';
import {
  buildCustomerFormFromCustomer,
  buildCustomerPayloadFromForm,
  EMPTY_CUSTOMER_FORM,
} from './customerFormHelpers';

const customer: Customer = {
  id: 'c-1',
  ownerId: 'ws-1',
  name: 'Ana Paula',
  phone: '11999999999',
  document: '123',
  address: 'Rua A',
  notes: 'VIP',
  creditLimitCents: 25000,
  createdAtMs: 1,
  updatedAtMs: 1,
};

describe('customerFormHelpers', () => {
  it('preenche valores de edição convertendo limite de centavos para entrada textual', () => {
    const form = buildCustomerFormFromCustomer(customer);
    expect(form.name).toBe('Ana Paula');
    expect(form.creditLimitText).toBe('250,00');

    const formZero = buildCustomerFormFromCustomer({ ...customer, creditLimitCents: 0 });
    expect(formZero.creditLimitText).toBe('');
  });

  it('valida limite de crédito e gera payload em centavos', () => {
    const emptyLimit = buildCustomerPayloadFromForm({
      ...EMPTY_CUSTOMER_FORM,
      name: 'Ana',
      creditLimitText: '',
    });
    expect('payload' in emptyLimit && emptyLimit.payload.creditLimitCents).toBe(0);

    const ok = buildCustomerPayloadFromForm({
      ...EMPTY_CUSTOMER_FORM,
      name: 'Ana',
      creditLimitText: '150,50',
    });
    expect('payload' in ok && ok.payload.creditLimitCents).toBe(15050);

    const invalid = buildCustomerPayloadFromForm({
      ...EMPTY_CUSTOMER_FORM,
      name: 'Ana',
      creditLimitText: 'abc',
    });
    expect('error' in invalid).toBe(true);
  });
});
