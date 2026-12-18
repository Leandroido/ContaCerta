/**
 * Validador de registro de pagamentos e abatimentos de clientes.
 */
import type { PaymentInput, WorkspacePaymentMethod } from '@/src/types/ledger';
import { BLUEPRINT_LIMITS } from '@/src/utils/constants';
import { isValidPaymentMethodCode } from '@/src/utils/validators/paymentMethodValidators';

/** Valida cliente, valor positivo em centavos, data ISO e forma de pagamento ativa. */
export function validatePaymentInput(
  input: PaymentInput,
  allowedPaymentMethods?: ReadonlyArray<Pick<WorkspacePaymentMethod, 'code' | 'active'>>
): { valid: boolean; errors: string[]; sanitized: PaymentInput } {
  const errors: string[] = [];
  const amountCents = Math.round(input.amountCents);
  const notes = input.notes.trim().slice(0, BLUEPRINT_LIMITS.PAYMENT_NOTES_MAX);
  const method = input.method.trim();

  if (!input.customerId || !BLUEPRINT_LIMITS.ID_PATTERN.test(input.customerId)) {
    errors.push('Selecione um cliente válido.');
  }
  if (!Number.isInteger(amountCents) || amountCents <= 0 || amountCents > BLUEPRINT_LIMITS.PAYMENT_AMOUNT_CENTS_MAX) {
    errors.push('Informe um valor de pagamento maior que zero.');
  }
  if (!BLUEPRINT_LIMITS.ISO_DATE_PATTERN.test(input.paymentDate)) {
    errors.push('Data do pagamento inválida.');
  }
  if (!isValidPaymentMethodCode(method)) {
    errors.push('Selecione uma forma de pagamento válida.');
  } else if (
    allowedPaymentMethods &&
    allowedPaymentMethods.length > 0 &&
    !allowedPaymentMethods.some((m) => m.active && m.code === method)
  ) {
    errors.push('A forma de pagamento selecionada não está ativa.');
  }

  return {
    valid: errors.length === 0,
    errors,
    sanitized: {
      customerId: input.customerId,
      amountCents,
      paymentDate: input.paymentDate,
      method,
      notes,
    },
  };
}
