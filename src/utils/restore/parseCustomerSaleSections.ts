import type { CsvSectionParseContext } from '@/src/types/databaseRestore';
import type { Customer, Sale } from '@/src/types/ledger';
import { BLUEPRINT_LIMITS } from '@/src/utils/constants';
import { getCsvCol, parseCsvPositiveInt } from '@/src/utils/restore/csvRestoreHelpers';
import { isValidId } from '@/src/utils/validators';

/** Faz parse das seções CLIENTES e VENDAS do CSV. */
export function parseCustomerSaleCsvSection(section: string, ctx: CsvSectionParseContext): boolean {
  const { headers, cells, rowNum, result, warnings } = ctx;
  const col = (name: string, fallbackIdx = -1) => getCsvCol(headers, cells, name, fallbackIdx);

  if (section === 'CLIENTES') {
    const id = col('id', 0);
    const name = col('name', 1).slice(0, BLUEPRINT_LIMITS.CUSTOMER_NAME_MAX);
    if (!id || !isValidId(id) || !name) {
      warnings.push(`Linha ${rowNum}: cliente sem nome ou ID válido ignorado.`);
      return true;
    }
    const rawContactDate = col('last_contact_date', 8);
    const rawContactNote = col('last_contact_note', 9);
    const colOrLegacy = (name: string, primaryIdx: number, legacyIdx: number) =>
      headers.includes(name) ? col(name, primaryIdx) : col(name, primaryIdx) || col(name, legacyIdx);
    const customer: Customer = {
      id,
      name,
      phone: col('phone', 2).slice(0, BLUEPRINT_LIMITS.CUSTOMER_PHONE_MAX),
      document: col('document', 3).slice(0, BLUEPRINT_LIMITS.CUSTOMER_DOCUMENT_MAX),
      address: col('address', 4).slice(0, BLUEPRINT_LIMITS.CUSTOMER_ADDRESS_MAX),
      notes: col('notes', 5).slice(0, BLUEPRINT_LIMITS.CUSTOMER_NOTES_MAX),
      creditLimitCents: parseCsvPositiveInt(col('credit_limit_cents', 6)),
      ownerId: colOrLegacy('owner_id', 10, 8),
      createdAtMs: parseCsvPositiveInt(colOrLegacy('created_at_ms', 11, 9)) || Date.now(),
      updatedAtMs: parseCsvPositiveInt(colOrLegacy('updated_at_ms', 12, 10)) || Date.now(),
    };
    if (rawContactDate && BLUEPRINT_LIMITS.ISO_DATE_PATTERN.test(rawContactDate)) {
      customer.lastContactDate = rawContactDate;
    }
    if (rawContactNote) {
      customer.lastContactNote = rawContactNote.slice(0, BLUEPRINT_LIMITS.CUSTOMER_CONTACT_NOTE_MAX);
    }
    result.customers.push(customer);
    return true;
  }

  if (section === 'VENDAS') {
    const id = col('id', 0);
    const customerId = col('customer_id', 1);
    const saleDate = col('sale_date', 3);
    const dueDate = col('due_date', 4);
    if (!id || !isValidId(id) || !customerId || !BLUEPRINT_LIMITS.ISO_DATE_PATTERN.test(saleDate)) {
      warnings.push(`Linha ${rowNum}: venda com datas ou identificador inválidos ignorada.`);
      return true;
    }
    const costRaw = col('cost_total_cents', 6);
    const sale: Sale = {
      id,
      customerId,
      customerNameSnapshot: col('customer_name_snapshot', 2).slice(0, BLUEPRINT_LIMITS.CUSTOMER_NAME_MAX),
      saleDate,
      dueDate: BLUEPRINT_LIMITS.ISO_DATE_PATTERN.test(dueDate) ? dueDate : saleDate,
      discountCents: parseCsvPositiveInt(col('discount_cents', 5)),
      totalCents: parseCsvPositiveInt(col('total_cents', 7)),
      itemCount: parseCsvPositiveInt(col('item_count', 9)) || 1,
      status: col('status', 10) === 'cancelled' ? 'cancelled' : 'open',
      notes: col('notes', 11).slice(0, BLUEPRINT_LIMITS.SALE_NOTES_MAX),
      ownerId: col('owner_id', 12),
      createdAtMs: parseCsvPositiveInt(col('created_at_ms', 13)) || Date.now(),
      updatedAtMs: parseCsvPositiveInt(col('updated_at_ms', 14)) || Date.now(),
    };
    if (costRaw !== '') sale.costTotalCents = parseCsvPositiveInt(costRaw);
    result.sales.push(sale);
    return true;
  }

  return false;
}
