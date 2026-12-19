import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { LedgerSessionCtx } from '@/src/services/ledgerService';

const salesMocks = {
  createCustomerRecord: vi.fn(),
  updateCustomerRecord: vi.fn(),
  deleteCustomerRecord: vi.fn(),
  recordCustomerContactRecord: vi.fn(),
  clearCustomerContactRecord: vi.fn(),
  createCreditSaleRecord: vi.fn(),
  updateCreditSaleRecord: vi.fn(),
  cancelSaleRecord: vi.fn(),
  deleteSaleWithItemsRecord: vi.fn(),
  createPaymentRecord: vi.fn(),
  deletePaymentRecord: vi.fn(),
  importWorkspaceBackupRecords: vi.fn(),
  seedSampleDataRecords: vi.fn(),
};

vi.mock('@/src/services/ledgerService', async () => {
  const actual = await vi.importActual<typeof import('@/src/services/ledgerService')>('@/src/services/ledgerService');
  return {
    ...actual,
    createCustomerRecord: (...args: unknown[]) => salesMocks.createCustomerRecord(...args),
    updateCustomerRecord: (...args: unknown[]) => salesMocks.updateCustomerRecord(...args),
    deleteCustomerRecord: (...args: unknown[]) => salesMocks.deleteCustomerRecord(...args),
    recordCustomerContactRecord: (...args: unknown[]) => salesMocks.recordCustomerContactRecord(...args),
    clearCustomerContactRecord: (...args: unknown[]) => salesMocks.clearCustomerContactRecord(...args),
    createCreditSaleRecord: (...args: unknown[]) => salesMocks.createCreditSaleRecord(...args),
    updateCreditSaleRecord: (...args: unknown[]) => salesMocks.updateCreditSaleRecord(...args),
    cancelSaleRecord: (...args: unknown[]) => salesMocks.cancelSaleRecord(...args),
    deleteSaleWithItemsRecord: (...args: unknown[]) => salesMocks.deleteSaleWithItemsRecord(...args),
    createPaymentRecord: (...args: unknown[]) => salesMocks.createPaymentRecord(...args),
    deletePaymentRecord: (...args: unknown[]) => salesMocks.deletePaymentRecord(...args),
    importWorkspaceBackupRecords: (...args: unknown[]) => salesMocks.importWorkspaceBackupRecords(...args),
    seedSampleDataRecords: (...args: unknown[]) => salesMocks.seedSampleDataRecords(...args),
  };
});

import { useLedgerSalesAndWorkspaceMutations } from '@/src/hooks/ledgerData/useLedgerSalesAndWorkspaceMutations';
import type { ParsedWorkspaceBackup } from '@/src/utils/databaseRestore';

describe('useLedgerSalesAndWorkspaceMutations', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('delega mutações de clientes, vendas, cancelamentos, pagamentos, backup e dados de exemplo', async () => {
    const ctx = { uid: 'u1', workspaceId: 'ws_1' } as unknown as LedgerSessionCtx;
    const customerInput = {
      name: 'Ana',
      phone: '',
      document: '',
      address: '',
      creditLimitCents: 0,
      notes: '',
    };
    const saleInput = {
      customerId: 'cust_1',
      saleDate: '2026-03-01',
      dueDate: '2026-03-10',
      discountCents: 0,
      notes: '',
      items: [],
    };
    const paymentInput = {
      customerId: 'cust_1',
      amountCents: 500,
      paymentDate: '2026-03-05',
      method: 'pix',
      notes: '',
    };
    const backup = { format: 'json' } as unknown as ParsedWorkspaceBackup;

    salesMocks.createCustomerRecord.mockResolvedValueOnce('cust_1');
    salesMocks.cancelSaleRecord.mockResolvedValueOnce(undefined);
    salesMocks.seedSampleDataRecords.mockResolvedValueOnce(undefined);

    const { result } = renderHook(() => useLedgerSalesAndWorkspaceMutations(() => ctx));

    await expect(result.current.createCustomer(customerInput)).resolves.toBe('cust_1');
    expect(salesMocks.createCustomerRecord).toHaveBeenCalledWith(ctx, customerInput);

    await result.current.updateCustomer('cust_1', customerInput);
    expect(salesMocks.updateCustomerRecord).toHaveBeenCalledWith(ctx, 'cust_1', customerInput);

    await result.current.deleteCustomer('cust_1');
    expect(salesMocks.deleteCustomerRecord).toHaveBeenCalledWith(ctx, 'cust_1');

    await result.current.recordCustomerContact('cust_1', '2026-03-02', 'WhatsApp');
    expect(salesMocks.recordCustomerContactRecord).toHaveBeenCalledWith(ctx, 'cust_1', '2026-03-02', 'WhatsApp');

    await result.current.clearCustomerContact('cust_1');
    expect(salesMocks.clearCustomerContactRecord).toHaveBeenCalledWith(ctx, 'cust_1');

    await result.current.createCreditSale(saleInput);
    expect(salesMocks.createCreditSaleRecord).toHaveBeenCalledWith(ctx, saleInput);

    await result.current.updateCreditSale('sale_1', saleInput);
    expect(salesMocks.updateCreditSaleRecord).toHaveBeenCalledWith(ctx, 'sale_1', saleInput);

    await result.current.cancelSale('sale_1');
    expect(salesMocks.cancelSaleRecord).toHaveBeenCalledWith('ws_1', 'sale_1');

    await result.current.deleteSaleWithItems('sale_1');
    expect(salesMocks.deleteSaleWithItemsRecord).toHaveBeenCalledWith(ctx, 'sale_1');

    await result.current.createPayment(paymentInput);
    expect(salesMocks.createPaymentRecord).toHaveBeenCalledWith(ctx, paymentInput);

    await result.current.deletePayment('pay_1');
    expect(salesMocks.deletePaymentRecord).toHaveBeenCalledWith(ctx, 'pay_1');

    await result.current.importWorkspaceBackup(backup);
    expect(salesMocks.importWorkspaceBackupRecords).toHaveBeenCalledWith(ctx, backup, 'skip_existing');

    await result.current.seedSampleData();
    expect(salesMocks.seedSampleDataRecords).toHaveBeenCalledWith(ctx);
  });
});
