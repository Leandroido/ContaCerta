import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { LedgerSessionCtx } from '@/src/services/ledgerService';

const salesMocks = {
  createCustomerRecord: vi.fn(),
  createCreditSaleRecord: vi.fn(),
  cancelSaleRecord: vi.fn(),
  createPaymentRecord: vi.fn(),
  seedSampleDataRecords: vi.fn(),
};

vi.mock('@/src/services/ledgerService', async () => {
  const actual = await vi.importActual<typeof import('@/src/services/ledgerService')>('@/src/services/ledgerService');
  return {
    ...actual,
    createCustomerRecord: (...args: unknown[]) => salesMocks.createCustomerRecord(...args),
    createCreditSaleRecord: (...args: unknown[]) => salesMocks.createCreditSaleRecord(...args),
    cancelSaleRecord: (...args: unknown[]) => salesMocks.cancelSaleRecord(...args),
    createPaymentRecord: (...args: unknown[]) => salesMocks.createPaymentRecord(...args),
    seedSampleDataRecords: (...args: unknown[]) => salesMocks.seedSampleDataRecords(...args),
  };
});

import { useLedgerSalesAndWorkspaceMutations } from '@/src/hooks/ledgerData/useLedgerSalesAndWorkspaceMutations';

describe('useLedgerSalesAndWorkspaceMutations', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('delega mutações de clientes, vendas, cancelamentos, pagamentos e dados de exemplo', async () => {
    const ctx = { uid: 'u1', workspaceId: 'ws_1' } as unknown as LedgerSessionCtx;
    salesMocks.createCustomerRecord.mockResolvedValueOnce('cust_1');
    salesMocks.cancelSaleRecord.mockResolvedValueOnce(undefined);
    salesMocks.seedSampleDataRecords.mockResolvedValueOnce(undefined);

    const { result } = renderHook(() => useLedgerSalesAndWorkspaceMutations(() => ctx));

    await expect(
      result.current.createCustomer({
        name: 'Ana',
        phone: '',
        document: '',
        address: '',
        creditLimitCents: 0,
        notes: '',
      })
    ).resolves.toBe('cust_1');
    expect(salesMocks.createCustomerRecord).toHaveBeenCalledWith(ctx, expect.objectContaining({ name: 'Ana' }));

    await result.current.cancelSale('sale_1');
    expect(salesMocks.cancelSaleRecord).toHaveBeenCalledWith('ws_1', 'sale_1');

    await result.current.seedSampleData();
    expect(salesMocks.seedSampleDataRecords).toHaveBeenCalledWith(ctx);
  });
});
