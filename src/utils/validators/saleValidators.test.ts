import { describe, expect, it } from 'vitest';
import type { SaleInput } from '@/src/types/ledger';
import { BLUEPRINT_LIMITS } from '@/src/utils/constants';
import { buildCashSalePaymentNotes, validateSaleInput } from '@/src/utils/validators/saleValidators';

function baseSaleInput(): SaleInput {
  return {
    customerId: 'cust_1',
    saleDate: '2026-04-10',
    dueDate: '2026-04-20',
    discountCents: 0,
    notes: '',
    items: [
      {
        productId: 'prod_1',
        productNameSnapshot: 'Bolo de Milho',
        unitSnapshot: 'un',
        quantity: 2,
        unitPriceCents: 1500,
      },
    ],
  };
}

describe('saleValidators', () => {
  it('validates totals, discounts and allowed payment methods on valid sales', () => {
    const res = validateSaleInput({
      ...baseSaleInput(),
      discountCents: 500,
      cashPayment: { method: 'pix' },
    });
    expect(res).toEqual({
      valid: true,
      errors: [],
      grossTotalCents: 3000,
      discountCents: 500,
      totalCents: 2500,
    });
  });

  it('rejects invalid customer, bad dates, dueDate before saleDate, empty and oversized item lists', () => {
    const badHeader = validateSaleInput({
      ...baseSaleInput(),
      customerId: 'bad id!',
      saleDate: '10/04/2026',
      dueDate: '05/04/2026',
      items: [],
    });
    expect(badHeader.valid).toBe(false);
    expect(badHeader.errors).toEqual(
      expect.arrayContaining([
        'Selecione um cliente válido.',
        'Data da venda inválida.',
        'Data de vencimento inválida.',
        'Adicione pelo menos um produto à venda.',
      ])
    );

    const pastDue = validateSaleInput({
      ...baseSaleInput(),
      saleDate: '2026-04-20',
      dueDate: '2026-04-10',
    });
    expect(pastDue.errors).toContain('O vencimento não pode ser anterior à data da venda.');

    const tooMany = Array.from({ length: BLUEPRINT_LIMITS.SALE_MAX_ITEMS + 1 }, (_, i) => ({
      ...baseSaleInput().items[0],
      productId: `prod_${i}`,
    }));
    expect(validateSaleInput({ ...baseSaleInput(), items: tooMany }).errors).toContain(
      `Máximo de ${BLUEPRINT_LIMITS.SALE_MAX_ITEMS} itens por venda.`
    );
  });

  it('rejects invalid line item productId, quantity, unitPriceCents and discount boundaries', () => {
    expect(
      validateSaleInput({
        ...baseSaleInput(),
        items: [{ ...baseSaleInput().items[0], productId: 'x y' }],
      }).errors
    ).toContain('Produto inválido na lista de itens.');

    expect(
      validateSaleInput({
        ...baseSaleInput(),
        items: [{ ...baseSaleInput().items[0], quantity: 0 }],
      }).errors
    ).toContain('Quantidade inválida para "Bolo de Milho".');

    expect(
      validateSaleInput({
        ...baseSaleInput(),
        items: [{ ...baseSaleInput().items[0], unitPriceCents: 15.5 }],
      }).errors
    ).toContain('Preço inválido para "Bolo de Milho".');

    expect(validateSaleInput({ ...baseSaleInput(), discountCents: -10 }).errors).toContain(
      'Informe um valor de desconto válido.'
    );
    expect(validateSaleInput({ ...baseSaleInput(), discountCents: 3000 }).errors).toContain(
      'O desconto deve ser menor que o subtotal dos itens.'
    );
    expect(
      validateSaleInput({
        ...baseSaleInput(),
        items: [{ ...baseSaleInput().items[0], unitPriceCents: 0 }],
      }).errors
    ).toContain('O valor total da venda deve ser maior que R$ 0,00.');
  });

  it('enforces configured active payment methods for cash sales and formats cash payment notes', () => {
    const allowed = [
      { code: 'pix', active: true },
      { code: 'cheque', active: false },
    ];
    expect(
      validateSaleInput({ ...baseSaleInput(), cashPayment: { method: 'cheque' } }, allowed).errors
    ).toContain('Selecione uma forma de pagamento válida para a venda à vista.');

    expect(
      validateSaleInput({ ...baseSaleInput(), cashPayment: { method: 'pix' } }, allowed).valid
    ).toBe(true);

    expect(buildCashSalePaymentNotes('   ')).toBe('Venda à vista');
    expect(buildCashSalePaymentNotes('Entrega portaria')).toBe('Venda à vista — Entrega portaria');
    expect(buildCashSalePaymentNotes('A'.repeat(BLUEPRINT_LIMITS.PAYMENT_NOTES_MAX + 30)).length).toBe(
      BLUEPRINT_LIMITS.PAYMENT_NOTES_MAX
    );
  });
});
