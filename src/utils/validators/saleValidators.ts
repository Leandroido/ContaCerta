/**
 * Validadores de lançamento de vendas e composição de notas de venda à vista.
 */
import type { SaleInput, WorkspacePaymentMethod } from '@/src/types/ledger';
import { BLUEPRINT_LIMITS, VALID_PAYMENT_METHODS } from '@/src/utils/constants';
import { calculateLineSubtotalCents } from '@/src/utils/formatters';
import { isValidPaymentMethodCode } from '@/src/utils/validators/paymentMethodValidators';

/** Valida cliente, datas, itens, desconto, total e forma de pagamento de uma venda. */
export function validateSaleInput(
  input: SaleInput,
  allowedPaymentMethods?: ReadonlyArray<Pick<WorkspacePaymentMethod, 'code' | 'active'>>
): {
  valid: boolean;
  errors: string[];
  grossTotalCents: number;
  discountCents: number;
  totalCents: number;
} {
  const errors: string[] = [];

  if (!input.customerId || !BLUEPRINT_LIMITS.ID_PATTERN.test(input.customerId)) {
    errors.push('Selecione um cliente válido.');
  }
  if (!BLUEPRINT_LIMITS.ISO_DATE_PATTERN.test(input.saleDate)) {
    errors.push('Data da venda inválida.');
  }
  if (!BLUEPRINT_LIMITS.ISO_DATE_PATTERN.test(input.dueDate)) {
    errors.push('Data de vencimento inválida.');
  }
  if (input.dueDate < input.saleDate) {
    errors.push('O vencimento não pode ser anterior à data da venda.');
  }
  if (input.items.length === 0) {
    errors.push('Adicione pelo menos um produto à venda.');
  }
  if (input.items.length > BLUEPRINT_LIMITS.SALE_MAX_ITEMS) {
    errors.push(`Máximo de ${BLUEPRINT_LIMITS.SALE_MAX_ITEMS} itens por venda.`);
  }

  let grossTotalCents = 0;
  for (const item of input.items) {
    if (!item.productId || !BLUEPRINT_LIMITS.ID_PATTERN.test(item.productId)) {
      errors.push('Produto inválido na lista de itens.');
      break;
    }
    if (!Number.isFinite(item.quantity) || item.quantity <= 0 || item.quantity > BLUEPRINT_LIMITS.SALE_QTY_MAX) {
      errors.push(`Quantidade inválida para "${item.productNameSnapshot}".`);
      break;
    }
    if (!Number.isInteger(item.unitPriceCents) || item.unitPriceCents < 0 || item.unitPriceCents > BLUEPRINT_LIMITS.UNIT_PRICE_CENTS_MAX) {
      errors.push(`Preço inválido para "${item.productNameSnapshot}".`);
      break;
    }
    grossTotalCents += calculateLineSubtotalCents(item.quantity, item.unitPriceCents);
  }

  const rawDiscount = input.discountCents ?? 0;
  const discountCents = Number.isFinite(rawDiscount) ? Math.round(rawDiscount) : -1;
  if (!Number.isInteger(discountCents) || discountCents < 0 || discountCents > BLUEPRINT_LIMITS.SALE_TOTAL_CENTS_MAX) {
    errors.push('Informe um valor de desconto válido.');
  } else if (grossTotalCents > 0 && discountCents >= grossTotalCents) {
    errors.push('O desconto deve ser menor que o subtotal dos itens.');
  }

  const totalCents = Math.max(0, grossTotalCents - Math.max(0, discountCents));
  if ((totalCents <= 0 || totalCents > BLUEPRINT_LIMITS.SALE_TOTAL_CENTS_MAX) && errors.length === 0) {
    errors.push('O valor total da venda deve ser maior que R$ 0,00.');
  }

  if (input.cashPayment) {
    const methodCode = input.cashPayment.method;
    const hasConfigured = Boolean(allowedPaymentMethods && allowedPaymentMethods.length > 0);
    const isAllowed = hasConfigured
      ? allowedPaymentMethods!.some((m) => m.active && m.code === methodCode)
      : VALID_PAYMENT_METHODS.includes(methodCode);
    if (!isValidPaymentMethodCode(methodCode) || !isAllowed) {
      errors.push('Selecione uma forma de pagamento válida para a venda à vista.');
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    grossTotalCents,
    discountCents: Math.max(0, discountCents),
    totalCents,
  };
}

/** Formata a observação padrão para o pagamento automático criado em vendas à vista. */
export function buildCashSalePaymentNotes(saleNotes: string): string {
  const trimmed = saleNotes.trim();
  if (!trimmed) return 'Venda à vista';
  return `Venda à vista — ${trimmed}`.slice(0, BLUEPRINT_LIMITS.PAYMENT_NOTES_MAX);
}
