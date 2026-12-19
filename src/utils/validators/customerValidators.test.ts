import { describe, expect, it } from 'vitest';
import { validateCustomerInput } from '@/src/utils/validators/customerValidators';

describe('customerValidators', () => {
  it('sanitiza e valida cliente válido', () => {
    const res = validateCustomerInput({
      name: '  Ana Silva  ',
      phone: ' 11999990000 ',
      document: ' 123 ',
      address: ' Rua A ',
      notes: ' VIP ',
      creditLimitCents: 15000.4,
    });
    expect(res).toEqual({
      valid: true,
      errors: [],
      sanitized: {
        name: 'Ana Silva',
        phone: '11999990000',
        document: '123',
        address: 'Rua A',
        notes: 'VIP',
        creditLimitCents: 15000,
      },
    });
  });

  it('rejeita nome vazio e limite de crédito negativo', () => {
    const res = validateCustomerInput({
      name: '   ',
      phone: '',
      document: '',
      address: '',
      notes: '',
      creditLimitCents: -10,
    });
    expect(res.valid).toBe(false);
    expect(res.errors).toHaveLength(2);
  });
});
