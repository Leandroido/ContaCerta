import { describe, expect, it } from 'vitest';
import type { WorkspacePaymentMethod } from '@/src/types/ledger';
import {
  getPaymentMethodLabel,
  isValidPaymentMethodCode,
  mergePaymentMethodOptions,
  normalizePaymentMethodCode,
  validatePaymentMethodInput,
} from '@/src/utils/validators/paymentMethodValidators';

const dbMethods: WorkspacePaymentMethod[] = [
  { id: 'm1', ownerId: 'u1', code: 'pix', label: 'Pix Instantâneo', active: true, createdAtMs: 1, updatedAtMs: 1 },
  { id: 'm2', ownerId: 'u1', code: 'cheque', label: 'Cheque', active: false, createdAtMs: 1, updatedAtMs: 1 },
];

describe('paymentMethodValidators', () => {
  it('normaliza e valida códigos de forma de pagamento', () => {
    expect(normalizePaymentMethodCode('Vale Refeição!')).toBe('vale_refeicao');
    expect(isValidPaymentMethodCode('vale_refeicao')).toBe(true);
    expect(isValidPaymentMethodCode('INVALIDO!')).toBe(false);
  });

  it('valida duplicidade por código e rótulo', () => {
    expect(validatePaymentMethodInput({ code: '', label: '' }).valid).toBe(false);
    expect(validatePaymentMethodInput({ code: '', label: 'Pix' }, dbMethods).valid).toBe(false);
    expect(validatePaymentMethodInput({ code: 'novo', label: 'Cheque' }, dbMethods).valid).toBe(false);
    expect(validatePaymentMethodInput({ code: 'pix', label: 'Pix Instantâneo' }, dbMethods, 'm1').valid).toBe(true);
    expect(validatePaymentMethodInput({ code: '', label: 'Cartão Débito' }, dbMethods)).toEqual({
      valid: true,
      errors: [],
      sanitized: { code: 'cartao_debito', label: 'Cartão Débito', active: true },
    });
  });

  it('mescla opções ativas/inativas e resolve rótulos priorizando o banco', () => {
    expect(mergePaymentMethodOptions(dbMethods, false)).toHaveLength(1);
    expect(mergePaymentMethodOptions(dbMethods, true)).toHaveLength(2);
    expect(mergePaymentMethodOptions([])).toHaveLength(5);

    expect(getPaymentMethodLabel('pix', dbMethods)).toBe('Pix Instantâneo');
    expect(getPaymentMethodLabel('dinheiro', dbMethods)).toBe('Dinheiro');
    expect(getPaymentMethodLabel('', dbMethods)).toBe('Outro');
  });
});
