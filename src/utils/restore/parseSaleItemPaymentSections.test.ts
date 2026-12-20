import { describe, expect, it } from 'vitest';
import { createEmptyBackupResult } from '@/src/utils/restore/csvRestoreHelpers';
import { parseSaleItemPaymentCsvSection } from '@/src/utils/restore/parseSaleItemPaymentSections';

describe('parseSaleItemPaymentCsvSection', () => {
  it('faz parse de itens vendidos e pagamentos validando valores mínimos', () => {
    const warnings: string[] = [];
    const result = createEmptyBackupResult(warnings);

    parseSaleItemPaymentCsvSection('ITENS_VENDIDOS', {
      headers: [
        'id', 'sale_id', 'customer_id', 'product_id', 'product_name_snapshot',
        'unit_snapshot', 'quantity', 'unit_price_cents', 'subtotal_cents',
        'unit_cost_cents', 'cost_subtotal_cents', 'sale_date', 'due_date', 'owner_id', 'created_at_ms',
      ],
      cells: [
        'si_1', 's_1', 'c_1', 'p_1', 'Bolo',
        'un', '2', '1500', '3000',
        '700', '1400', '2026-03-01', '2026-03-10', 'u_1', '10',
      ],
      rowNum: 2,
      result,
      warnings,
    });

    parseSaleItemPaymentCsvSection('PAGAMENTOS', {
      headers: ['id', 'customer_id', 'amount_cents', 'fmt', 'payment_date', 'method', 'notes', 'owner_id', 'created_at_ms'],
      cells: ['pay_1', 'c_1', '1500', '15,00', '2026-03-05', 'pix', 'Parcial', 'u_1', '20'],
      rowNum: 3,
      result,
      warnings,
    });

    parseSaleItemPaymentCsvSection('PAGAMENTOS', {
      headers: ['id', 'customer_id', 'amount_cents'],
      cells: ['pay_zero', 'c_1', '0'],
      rowNum: 4,
      result,
      warnings,
    });

    expect(result.saleItems[0]?.costSubtotalCents).toBe(1400);
    expect(result.payments[0]?.method).toBe('pix');
    expect(warnings).toHaveLength(1);
  });

  it('retorna false para seção desconhecida e aplica defaults em registros parciais ou inválidos', () => {
    const warnings: string[] = [];
    const result = createEmptyBackupResult(warnings);

    expect(
      parseSaleItemPaymentCsvSection('OUTRA_SECAO', {
        headers: [],
        cells: [],
        rowNum: 1,
        result,
        warnings,
      })
    ).toBe(false);

    expect(
      parseSaleItemPaymentCsvSection('ITENS_VENDIDOS', {
        headers: ['id', 'sale_id', 'product_id'],
        cells: ['', 's_1', 'p_1'],
        rowNum: 2,
        result,
        warnings,
      })
    ).toBe(true);
    expect(warnings).toHaveLength(1);

    parseSaleItemPaymentCsvSection('ITENS_VENDIDOS', {
      headers: [
        'id', 'sale_id', 'customer_id', 'product_id', 'product_name_snapshot',
        'unit_snapshot', 'quantity', 'unit_price_cents', 'subtotal_cents',
        'unit_cost_cents', 'cost_subtotal_cents', 'sale_date', 'due_date', 'owner_id', 'created_at_ms',
      ],
      cells: ['si_2', 's_1', 'c_1', 'p_1', 'Pão', '', '0', '500', '', '', '', '', '', 'u_1', ''],
      rowNum: 3,
      result,
      warnings,
    });

    const parsedItem = result.saleItems[0];
    expect(parsedItem?.unitSnapshot).toBe('un');
    expect(parsedItem?.quantity).toBe(1);
    expect(parsedItem?.subtotalCents).toBe(0);
    expect(parsedItem?.saleDate).toBe('2026-01-01');
    expect(parsedItem?.dueDate).toBe('2026-01-01');
    expect(parsedItem?.unitCostCents).toBeUndefined();
    expect(parsedItem?.costSubtotalCents).toBeUndefined();

    parseSaleItemPaymentCsvSection('ITENS_VENDIDOS', {
      headers: [
        'id', 'sale_id', 'customer_id', 'product_id', 'product_name_snapshot',
        'unit_snapshot', 'quantity', 'unit_price_cents', 'subtotal_cents',
      ],
      cells: ['si_3', 's_1', 'c_1', 'p_1', 'Café', 'kg', '2', '450', ''],
      rowNum: 4,
      result,
      warnings,
    });
    expect(result.saleItems[1]?.subtotalCents).toBe(900);

    parseSaleItemPaymentCsvSection('PAGAMENTOS', {
      headers: ['id', 'customer_id', 'amount_cents', 'fmt', 'payment_date', 'method', 'notes', 'owner_id', 'created_at_ms'],
      cells: ['pay_2', 'c_1', '800', '', 'data-invalida', '', 'Obs', 'u_1', ''],
      rowNum: 4,
      result,
      warnings,
    });

    const parsedPayment = result.payments[0];
    expect(parsedPayment?.paymentDate).toBe('2026-01-01');
    expect(parsedPayment?.method).toBe('dinheiro');
    expect(parsedPayment?.createdAtMs).toBeGreaterThan(0);
  });
});
