/**
 * Funções puras de validação e construção de registros para formas de pagamento.
 */
import type { Payment, WorkspacePaymentMethod, WorkspacePaymentMethodInput } from '@/src/types/ledger';
import { validatePaymentMethodInput } from '@/src/utils/ledger';

export interface SanitizedPaymentMethod {
  code: string;
  label: string;
  active: boolean;
}

/** Valida os dados de criação de uma forma de pagamento e retorna os campos higienizados. */
export function assertValidPaymentMethodCreate(
  input: WorkspacePaymentMethodInput,
  existingMethods: Iterable<WorkspacePaymentMethod>
): SanitizedPaymentMethod {
  const check = validatePaymentMethodInput(input, Array.from(existingMethods));
  if (!check.valid) throw new Error(check.errors[0]);
  return check.sanitized;
}

/** Monta o objeto local de uma forma de pagamento recém-criada. */
export function buildCreatedPaymentMethod(
  id: string,
  ownerId: string,
  sanitized: SanitizedPaymentMethod,
  now: number
): WorkspacePaymentMethod {
  return {
    id,
    ownerId,
    code: sanitized.code,
    label: sanitized.label,
    active: sanitized.active,
    createdAtMs: now,
    updatedAtMs: now,
  };
}

/** Valida a atualização de uma forma de pagamento garantindo integridade histórica de código. */
export function assertValidPaymentMethodUpdate(
  methodId: string,
  input: WorkspacePaymentMethodInput,
  methodsMap: ReadonlyMap<string, WorkspacePaymentMethod>,
  payments: Iterable<Pick<Payment, 'method'>>
): { existing: WorkspacePaymentMethod; sanitized: SanitizedPaymentMethod } {
  const existing = methodsMap.get(methodId);
  if (!existing) throw new Error('Forma de pagamento não encontrada.');

  const check = validatePaymentMethodInput(input, Array.from(methodsMap.values()), methodId);
  if (!check.valid) throw new Error(check.errors[0]);

  if (existing.code !== check.sanitized.code) {
    for (const payment of payments) {
      if (payment.method === existing.code) {
        throw new Error(
          'O código desta forma de pagamento não pode ser alterado porque já existem pagamentos registrados com ele; edite apenas o nome de exibição.'
        );
      }
    }
  }

  return { existing, sanitized: check.sanitized };
}
