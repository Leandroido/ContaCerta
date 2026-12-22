/**
 * Construtor de comandos DML (INSERT INTO) para o backup SQL completo da empresa.
 */
import type { WorkspaceBackupPayload } from '@/src/types/databaseBackup';
import { escapeSqlString } from '@/src/utils/backup/backupFormatters';
import { appendSqlCatalogInsertStatements } from '@/src/utils/backup/sqlCatalogInsertBuilder';

const sqlInt = (value: number | undefined) => (value !== undefined ? String(Math.round(value)) : 'NULL');
const sqlNum = (value: number | undefined) => (value !== undefined ? String(Number(value)) : 'NULL');
const sqlBool = (value: boolean | undefined) => (value === undefined ? 'NULL' : value ? 'TRUE' : 'FALSE');
const sqlStr = (value: string | undefined) => (value !== undefined && value !== '' ? escapeSqlString(value) : 'NULL');

/** Anexa comandos INSERT INTO para empresa, catálogos, produção, produtos, clientes, vendas, itens e pagamentos. */
export function appendSqlInsertStatements(
  lines: string[],
  payload: WorkspaceBackupPayload
): void {
  const { workspace, products, customers, sales, saleItems, payments } = payload;

  if (workspace) {
    lines.push(
      `INSERT INTO workspaces (id, owner_id, name, pix_key, created_at_ms, updated_at_ms) VALUES (${escapeSqlString(workspace.id)}, ${escapeSqlString(workspace.ownerId)}, ${escapeSqlString(workspace.name)}, ${escapeSqlString(workspace.pixKey ?? '')}, ${Math.round(workspace.createdAtMs)}, ${Math.round(workspace.updatedAtMs)});`,
      ''
    );
  }

  appendSqlCatalogInsertStatements(lines, payload);

  for (const p of products) {
    lines.push(
      `INSERT INTO products (id, owner_id, name, sku, category, unit, unit_price_cents, cost_price_cents, recipe_yield, recipe_completed, recipe_notes, is_kit, kit_pricing_mode, active, show_in_sales, created_at_ms, updated_at_ms) VALUES (${escapeSqlString(p.id)}, ${escapeSqlString(p.ownerId)}, ${escapeSqlString(p.name)}, ${escapeSqlString(p.sku)}, ${escapeSqlString(p.category)}, ${escapeSqlString(p.unit)}, ${Math.round(p.unitPriceCents)}, ${sqlInt(p.costPriceCents)}, ${sqlNum(p.recipeYield)}, ${sqlBool(p.recipeCompleted)}, ${sqlStr(p.recipeNotes)}, ${p.isKit ? 'TRUE' : 'FALSE'}, ${sqlStr(p.kitPricingMode)}, ${p.active ? 'TRUE' : 'FALSE'}, ${p.showInSales !== false ? 'TRUE' : 'FALSE'}, ${Math.round(p.createdAtMs)}, ${Math.round(p.updatedAtMs)});`
    );
  }
  if (products.length > 0) lines.push('');

  for (const c of customers) {
    lines.push(
      `INSERT INTO customers (id, owner_id, name, phone, document, address, notes, credit_limit_cents, last_contact_date, last_contact_note, created_at_ms, updated_at_ms) VALUES (${escapeSqlString(c.id)}, ${escapeSqlString(c.ownerId)}, ${escapeSqlString(c.name)}, ${escapeSqlString(c.phone)}, ${escapeSqlString(c.document)}, ${escapeSqlString(c.address)}, ${escapeSqlString(c.notes)}, ${Math.round(c.creditLimitCents)}, ${sqlStr(c.lastContactDate)}, ${sqlStr(c.lastContactNote)}, ${Math.round(c.createdAtMs)}, ${Math.round(c.updatedAtMs)});`
    );
  }
  if (customers.length > 0) lines.push('');

  for (const s of sales) {
    lines.push(
      `INSERT INTO sales (id, owner_id, customer_id, customer_name_snapshot, sale_date, due_date, discount_cents, cost_total_cents, total_cents, item_count, status, notes, created_at_ms, updated_at_ms) VALUES (${escapeSqlString(s.id)}, ${escapeSqlString(s.ownerId)}, ${escapeSqlString(s.customerId)}, ${escapeSqlString(s.customerNameSnapshot)}, ${escapeSqlString(s.saleDate)}, ${escapeSqlString(s.dueDate)}, ${Math.round(s.discountCents ?? 0)}, ${sqlInt(s.costTotalCents)}, ${Math.round(s.totalCents)}, ${Math.round(s.itemCount)}, ${escapeSqlString(s.status)}, ${escapeSqlString(s.notes)}, ${Math.round(s.createdAtMs)}, ${Math.round(s.updatedAtMs)});`
    );
  }
  if (sales.length > 0) lines.push('');

  for (const item of saleItems) {
    lines.push(
      `INSERT INTO sale_items (id, owner_id, sale_id, customer_id, product_id, product_name_snapshot, unit_snapshot, quantity, unit_price_cents, subtotal_cents, unit_cost_cents, cost_subtotal_cents, sale_date, due_date, created_at_ms) VALUES (${escapeSqlString(item.id)}, ${escapeSqlString(item.ownerId)}, ${escapeSqlString(item.saleId)}, ${escapeSqlString(item.customerId)}, ${escapeSqlString(item.productId)}, ${escapeSqlString(item.productNameSnapshot)}, ${escapeSqlString(item.unitSnapshot)}, ${Number(item.quantity)}, ${Math.round(item.unitPriceCents)}, ${Math.round(item.subtotalCents)}, ${sqlInt(item.unitCostCents)}, ${sqlInt(item.costSubtotalCents)}, ${escapeSqlString(item.saleDate)}, ${escapeSqlString(item.dueDate)}, ${Math.round(item.createdAtMs)});`
    );
  }
  if (saleItems.length > 0) lines.push('');

  for (const pay of payments) {
    lines.push(
      `INSERT INTO payments (id, owner_id, customer_id, amount_cents, payment_date, method, notes, created_at_ms) VALUES (${escapeSqlString(pay.id)}, ${escapeSqlString(pay.ownerId)}, ${escapeSqlString(pay.customerId)}, ${Math.round(pay.amountCents)}, ${escapeSqlString(pay.paymentDate)}, ${escapeSqlString(pay.method)}, ${escapeSqlString(pay.notes)}, ${Math.round(pay.createdAtMs)});`
    );
  }
  if (payments.length > 0) lines.push('');
}
