import { describe, expect, it } from 'vitest';
import { validatePaymentInput } from '@/src/utils/validators/paymentValidators';

describe('paymentValidators', () => {
  it('valida pagamento válido contra lista de métodos ativos', () => {
    const res = validatePaymentInput(
      {
        customerId: 'cust_1',
        amountCents: 2500,
        paymentDate: '2026-12-19',
        method: 'pix',
        notes: ' Pago via app ',
      },
      [{ code: 'pix', active: true }]
    );
    expect(res).toEqual({
      valid: true,
      errors: [],
      sanitized: {
        customerId: 'cust_1',
        amountCents: 2500,
        paymentDate: '2026-12-19',
        method: 'pix',
        notes: 'Pago via app',
      },
    });
  });

  it('rejeita cliente, valor, data e método inativo ou inválido', () => {
    const res = validatePaymentInput(
      {
        customerId: 'inválido!',
        amountCents: 0,
        paymentDate: '19/12/2026',
        method: 'cheque',
        notes: '',
      },
      [{ code: 'cheque', active: false }]
    );
    expect(res.valid).toBe(false);
    expect(res.errors).toHaveLength(4);
  });
});
