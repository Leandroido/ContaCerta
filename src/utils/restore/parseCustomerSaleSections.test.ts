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

  it('retorna false para seção desconhecida e aplica fallbacks em clientes e vendas parciais', () => {
    const warnings: string[] = [];
    const result = createEmptyBackupResult(warnings);

    expect(
      parseCustomerSaleCsvSection('DESCONHECIDA', { headers: [], cells: [], rowNum: 1, result, warnings })
    ).toBe(false);

    expect(
      parseCustomerSaleCsvSection('CLIENTES', {
        headers: ['id', 'name'],
        cells: ['c_bad', ''],
        rowNum: 2,
        result,
        warnings,
      })
    ).toBe(true);
    expect(warnings).toHaveLength(1);

    parseCustomerSaleCsvSection('CLIENTES', {
      headers: [],
      cells: ['c_2', 'Bruno', '', '', '', '', '0', '', 'u_fallback'],
      rowNum: 3,
      result,
      warnings,
    });
    const c2 = result.customers[0];
    expect(c2?.lastContactDate).toBeUndefined();
    expect(c2?.lastContactNote).toBeUndefined();
    expect(c2?.ownerId).toBe('u_fallback');

    parseCustomerSaleCsvSection('CLIENTES', {
      headers: ['id', 'name', 'owner_id', 'created_at_ms', 'updated_at_ms'],
      cells: ['c_3', 'Carla', '', '', ''],
      rowNum: 4,
      result,
      warnings,
    });
    expect(result.customers[1]?.createdAtMs).toBeGreaterThan(0);
    expect(result.customers[1]?.updatedAtMs).toBeGreaterThan(0);

    parseCustomerSaleCsvSection('VENDAS', {
      headers: [
        'id', 'customer_id', 'customer_name_snapshot', 'sale_date', 'due_date',
        'discount_cents', 'cost_total_cents', 'total_cents', 'fmt', 'item_count',
        'status', 'notes', 'owner_id', 'created_at_ms', 'updated_at_ms',
      ],
      cells: [
        's_2', 'c_2', 'Bruno', '2026-04-01', 'invalida',
        '0', '', '500', '', '0',
        'cancelled', '', 'u_1', '', '',
      ],
      rowNum: 5,
      result,
      warnings,
    });
    const s2 = result.sales[0];
    expect(s2?.dueDate).toBe('2026-04-01');
    expect(s2?.itemCount).toBe(1);
    expect(s2?.status).toBe('cancelled');
    expect(s2?.costTotalCents).toBeUndefined();
    expect(s2?.createdAtMs).toBeGreaterThan(0);
    expect(s2?.updatedAtMs).toBeGreaterThan(0);
  });

  it('não lê last_contact_date como ownerId quando owner_id está vazio no cabeçalho explícito', () => {
    const warnings: string[] = [];
    const result = createEmptyBackupResult(warnings);

    parseCustomerSaleCsvSection('CLIENTES', {
      headers: [
        'id', 'name', 'phone', 'document', 'address', 'notes', 'credit_limit_cents',
        'fmt', 'last_contact_date', 'last_contact_note', 'owner_id', 'created_at_ms', 'updated_at_ms',
      ],
      cells: [
        'c_empty_owner', 'Diego', '', '', '', '', '0',
        '0,00', '2026-04-10', 'Nota', '', '', '',
      ],
      rowNum: 2,
      result,
      warnings,
    });

    expect(result.customers[0]?.ownerId).toBe('');
    expect(result.customers[0]?.lastContactDate).toBe('2026-04-10');
    expect(result.customers[0]?.lastContactNote).toBe('Nota');
  });
});
