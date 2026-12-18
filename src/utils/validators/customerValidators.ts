/**
 * Validador de cadastro e edição de clientes.
 */
import type { CustomerInput } from '@/src/types/ledger';
import { BLUEPRINT_LIMITS } from '@/src/utils/constants';

/** Valida e sanitiza os campos cadastrais e limite de crédito do cliente. */
export function validateCustomerInput(input: CustomerInput): {
  valid: boolean;
  errors: string[];
  sanitized: CustomerInput;
} {
  const errors: string[] = [];
  const name = input.name.trim().slice(0, BLUEPRINT_LIMITS.CUSTOMER_NAME_MAX);
  const phone = input.phone.trim().slice(0, BLUEPRINT_LIMITS.CUSTOMER_PHONE_MAX);
  const document = input.document.trim().slice(0, BLUEPRINT_LIMITS.CUSTOMER_DOCUMENT_MAX);
  const address = input.address.trim().slice(0, BLUEPRINT_LIMITS.CUSTOMER_ADDRESS_MAX);
  const notes = input.notes.trim().slice(0, BLUEPRINT_LIMITS.CUSTOMER_NOTES_MAX);
  const creditLimitCents = Math.round(input.creditLimitCents);

  if (!name) {
    errors.push('Informe o nome do cliente.');
  }
  if (
    !Number.isInteger(creditLimitCents) ||
    creditLimitCents < 0 ||
    creditLimitCents > BLUEPRINT_LIMITS.CREDIT_LIMIT_CENTS_MAX
  ) {
    errors.push('Limite de crédito inválido.');
  }

  return {
    valid: errors.length === 0,
    errors,
    sanitized: {
      name,
      phone,
      document,
      address,
      notes,
      creditLimitCents,
    },
  };
}
