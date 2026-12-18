/**
 * Construtores das seções CSV financeiras: clientes, vendas, itens vendidos e pagamentos.
 */
import type { WorkspaceBackupPayload } from '@/src/types/databaseBackup';
import { appendCsvSection } from '@/src/utils/backup/backupFormatters';
import { formatBRL } from '@/src/utils/formatters';

/** Escreve no buffer CSV as movimentações comerciais e a carteira de clientes. */
export function appendCsvFinancialSections(
  lines: string[],
  payload: WorkspaceBackupPayload
): void {
  const { customers, sales, saleItems, payments } = payload;

  appendCsvSection(
    lines,
    '[CLIENTES]',
    [
      'id', 'name', 'phone', 'document', 'address', 'notes', 'credit_limit_cents',
      'credit_limit_brl', 'last_contact_date', 'last_contact_note', 'owner_id', 'created_at_ms', 'updated_at_ms',
    ],
    customers.map((c) => [
      c.id, c.name, c.phone, c.document, c.address, c.notes, c.creditLimitCents,
      formatBRL(c.creditLimitCents), c.lastContactDate ?? '', c.lastContactNote ?? '',
      c.ownerId, c.createdAtMs, c.updatedAtMs,
    ]),
    true
  );

  appendCsvSection(
    lines,
    '[VENDAS]',
    [
      'id', 'customer_id', 'customer_name_snapshot', 'sale_date', 'due_date', 'discount_cents',
      'cost_total_cents', 'total_cents', 'total_brl', 'item_count', 'status', 'notes',
      'owner_id', 'created_at_ms', 'updated_at_ms',
    ],
    sales.map((s) => [
      s.id, s.customerId, s.customerNameSnapshot, s.saleDate, s.dueDate,
      s.discountCents ?? 0, s.costTotalCents ?? '', s.totalCents, formatBRL(s.totalCents),
      s.itemCount, s.status, s.notes, s.ownerId, s.createdAtMs, s.updatedAtMs,
    ]),
    true
  );

  appendCsvSection(
    lines,
    '[ITENS_VENDIDOS]',
    [
      'id', 'sale_id', 'customer_id', 'product_id', 'product_name_snapshot', 'unit_snapshot',
      'quantity', 'unit_price_cents', 'subtotal_cents', 'unit_cost_cents', 'cost_subtotal_cents',
      'sale_date', 'due_date', 'owner_id', 'created_at_ms',
    ],
    saleItems.map((item) => [
      item.id, item.saleId, item.customerId, item.productId, item.productNameSnapshot,
      item.unitSnapshot, item.quantity, item.unitPriceCents, item.subtotalCents,
      item.unitCostCents ?? '', item.costSubtotalCents ?? '', item.saleDate, item.dueDate,
      item.ownerId, item.createdAtMs,
    ]),
    true
  );

  appendCsvSection(
    lines,
    '[PAGAMENTOS]',
    ['id', 'customer_id', 'amount_cents', 'amount_brl', 'payment_date', 'method', 'notes', 'owner_id', 'created_at_ms'],
    payments.map((pay) => [
      pay.id, pay.customerId, pay.amountCents, formatBRL(pay.amountCents),
      pay.paymentDate, pay.method, pay.notes, pay.ownerId, pay.createdAtMs,
    ]),
    true
  );

  if (lines[lines.length - 1] === '') lines.pop();
}
