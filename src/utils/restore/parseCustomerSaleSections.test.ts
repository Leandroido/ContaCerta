import { describe, expect, it } from 'vitest';
import { createEmptyBackupResult } from '@/src/utils/restore/csvRestoreHelpers';
import { parseCustomerSaleCsvSection } from '@/src/utils/restore/parseCustomerSaleSections';

describe('parseCustomerSaleCsvSection', () => {
  it('faz parse de clientes e vendas ignorando registros inválidos com aviso', () => {
    const warnings: string[] = [];
    const result = createEmptyBackupResult(warnings);

    parseCustomerSaleCsvSection('CLIENTES', {
      headers: [
        'id', 'name', 'phone', 'document', 'address', 'notes', 'credit_limit_cents',
        'fmt', 'last_contact_date', 'last_contact_note', 'owner_id', 'created_at_ms', 'updated_at_ms',
      ],
      cells: [
        'c_1', 'Ana', '11999999999', '', '', '', '10000',
        '100,00', '2026-03-02', 'Cobrança WhatsApp', 'u_1', '10', '20',
      ],
      rowNum: 2,
      result,
      warnings,
    });

    parseCustomerSaleCsvSection('VENDAS', {
      headers: [
        'id', 'customer_id', 'customer_name_snapshot', 'sale_date', 'due_date',
        'discount_cents', 'cost_total_cents', 'total_cents', 'fmt', 'item_count',
        'status', 'notes', 'owner_id', 'created_at_ms', 'updated_at_ms',
      ],
      cells: [
        's_1', 'c_1', 'Ana', '2026-03-01', '2026-03-10',
        '0', '1000', '2500', '25,00', '2',
        'open', 'Fiado', 'u_1', '10', '20',
      ],
      rowNum: 3,
      result,
      warnings,
    });

    parseCustomerSaleCsvSection('VENDAS', {
      headers: ['id', 'customer_id', 'sale_date'],
      cells: ['s_bad', 'c_1', 'data-invalida'],
      rowNum: 4,
      result,
      warnings,
    });

    expect(result.customers[0]?.lastContactDate).toBe('2026-03-02');
    expect(result.sales[0]?.totalCents).toBe(2500);
    expect(warnings).toHaveLength(1);
  });
});
