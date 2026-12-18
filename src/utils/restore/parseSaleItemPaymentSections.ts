import type { CsvSectionParseContext } from '@/src/types/databaseRestore';
import type { Payment, SaleItem } from '@/src/types/ledger';
import { BLUEPRINT_LIMITS } from '@/src/utils/constants';
import { getCsvCol, parseCsvNumber, parseCsvPositiveInt } from '@/src/utils/restore/csvRestoreHelpers';
import { isValidId } from '@/src/utils/validators';

/** Faz parse das seções ITENS_VENDIDOS e PAGAMENTOS do CSV. */
export function parseSaleItemPaymentCsvSection(section: string, ctx: CsvSectionParseContext): boolean {
  const { headers, cells, rowNum, result, warnings } = ctx;
  const col = (name: string, fallbackIdx = -1) => getCsvCol(headers, cells, name, fallbackIdx);

  if (section === 'ITENS_VENDIDOS') {
    const id = col('id', 0);
    const saleId = col('sale_id', 1);
    const productId = col('product_id', 3);
    if (!id || !isValidId(id) || !saleId || !productId) {
      warnings.push(`Linha ${rowNum}: item de venda inválido ignorado.`);
      return true;
    }
    const qty = parseCsvNumber(col('quantity', 6), 1);
    const unitPriceCents = parseCsvPositiveInt(col('unit_price_cents', 7));
    const subtotalCents = parseCsvPositiveInt(col('subtotal_cents', 8));
    const unitCostRaw = col('unit_cost_cents', 9);
    const costSubRaw = col('cost_subtotal_cents', 10);

    const saleItem: SaleItem = {
      id,
      saleId,
      customerId: col('customer_id', 2),
      productId,
      productNameSnapshot: col('product_name_snapshot', 4).slice(0, BLUEPRINT_LIMITS.PRODUCT_NAME_MAX),
      unitSnapshot: col('unit_snapshot', 5).slice(0, BLUEPRINT_LIMITS.PRODUCT_UNIT_MAX) || 'un',
      quantity: qty > 0 ? qty : 1,
      unitPriceCents,
      subtotalCents: subtotalCents || Math.round(qty * unitPriceCents),
      saleDate: col('sale_date', 11) || '2026-01-01',
      dueDate: col('due_date', 12) || '2026-01-01',
      ownerId: col('owner_id', 13),
      createdAtMs: parseCsvPositiveInt(col('created_at_ms', 14)) || Date.now(),
    };
    if (unitCostRaw !== '') saleItem.unitCostCents = parseCsvPositiveInt(unitCostRaw);
    if (costSubRaw !== '') saleItem.costSubtotalCents = parseCsvPositiveInt(costSubRaw);
    result.saleItems.push(saleItem);
    return true;
  }

  if (section === 'PAGAMENTOS') {
    const id = col('id', 0);
    const customerId = col('customer_id', 1);
    const amountCents = parseCsvPositiveInt(col('amount_cents', 2));
    const paymentDate = col('payment_date', 4);
    if (!id || !isValidId(id) || !customerId || amountCents <= 0) {
      warnings.push(`Linha ${rowNum}: pagamento inválido ignorado.`);
      return true;
    }
    result.payments.push({
      id,
      customerId,
      amountCents,
      paymentDate: BLUEPRINT_LIMITS.ISO_DATE_PATTERN.test(paymentDate) ? paymentDate : '2026-01-01',
      method: (col('method', 5) || 'dinheiro') as Payment['method'],
      notes: col('notes', 6).slice(0, BLUEPRINT_LIMITS.PAYMENT_NOTES_MAX),
      ownerId: col('owner_id', 7),
      createdAtMs: parseCsvPositiveInt(col('created_at_ms', 8)) || Date.now(),
    });
    return true;
  }

  return false;
}
