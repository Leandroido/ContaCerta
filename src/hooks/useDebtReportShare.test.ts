import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import type { Customer, CustomerBalanceSummary } from '@/src/types/ledger';

const reportMocks = vi.hoisted(() => ({
  triggerBlobDownload: vi.fn(),
  formatPhoneForWhatsApp: vi.fn(() => '5511999990000'),
  renderStatementToShareBlobs: vi.fn(),
}));

vi.mock('@/src/services/reportExportService', () => reportMocks);

import { useDebtReportShare } from './useDebtReportShare';

const customer: Customer = {
  id: 'c-1',
  ownerId: 'ws-1',
  name: 'Maria Clara',
  phone: '11999990000',
  document: '',
  address: '',
  notes: '',
  creditLimitCents: 0,
  createdAtMs: 1,
  updatedAtMs: 1,
};

const balances: CustomerBalanceSummary[] = [
  {
    customer,
    balanceDueCents: 2500,
    totalPurchasedCents: 2500,
    totalPaidCents: 0,
    overdueCents: 0,
    openSalesCount: 1,
  } as CustomerBalanceSummary,
];

describe('useDebtReportShare', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('gera CSV do extrato selecionado e copia resumo WhatsApp', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });

    const { result } = renderHook(() =>
      useDebtReportShare({
        workspaceName: 'Padaria',
        workspaceLogo: null,
        balances,
        sales: [],
        saleItems: [],
        payments: [],
        selectedCustomerId: 'c-1',
      })
    );

    expect(result.current.effectiveCustomerId).toBe('c-1');
    expect(result.current.statement).not.toBeNull();

    act(() => {
      result.current.handleExportCsv();
    });
    expect(reportMocks.triggerBlobDownload).toHaveBeenCalledTimes(1);

    await act(async () => {
      await result.current.handleCopyWhatsApp();
    });
    expect(writeText).toHaveBeenCalledTimes(1);
    expect(result.current.copied).toBe(true);
  });
});
