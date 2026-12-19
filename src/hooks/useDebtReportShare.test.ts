import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import type { Customer, CustomerBalanceSummary } from '@/src/types/ledger';

const reportMocks = vi.hoisted(() => ({
  triggerBlobDownload: vi.fn(),
  formatPhoneForWhatsApp: vi.fn(() => '5511999990000'),
  renderStatementToShareBlobs: vi.fn(),
}));

const shareActionMocks = vi.hoisted(() => ({
  shareStatementViaNavigatorOrPreview: vi.fn(),
}));

const shareTextMocks = vi.hoisted(() => ({
  copyShareImageOrFallbackText: vi.fn(),
}));

vi.mock('@/src/services/reportExportService', () => reportMocks);
vi.mock('@/src/utils/share/debtShareActions', () => shareActionMocks);
vi.mock('@/src/utils/share/debtShareText', async () => {
  const actual = await vi.importActual<typeof import('@/src/utils/share/debtShareText')>(
    '@/src/utils/share/debtShareText'
  );
  return {
    ...actual,
    copyShareImageOrFallbackText: shareTextMocks.copyShareImageOrFallbackText,
  };
});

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
    vi.useRealTimers();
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

  it('exibe erro quando clipboard bloqueia cópia de resumo', async () => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: vi.fn().mockRejectedValue(new Error('denied')) },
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

    await act(async () => {
      await result.current.handleCopyWhatsApp();
    });
    expect(result.current.actionFeedback?.type).toBe('error');
    expect(result.current.copied).toBe(false);
  });

  it('abre modal de prévia, copia imagem/feedback, revoga ObjectURL ao fechar e trata erro de compartilhamento', async () => {
    const revokeSpy = vi.fn();
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      writable: true,
      value: revokeSpy,
    });

    const preview = {
      previewUrl: 'blob:preview-1',
      pngBlob: new Blob(['png'], { type: 'image/png' }),
      waUrl: 'https://wa.me/5511999990000',
      summaryText: 'Resumo',
      customerName: 'Maria Clara',
    };
    shareActionMocks.shareStatementViaNavigatorOrPreview
      .mockResolvedValueOnce(preview)
      .mockRejectedValueOnce(new Error('Falha ao renderizar'));

    shareTextMocks.copyShareImageOrFallbackText
      .mockResolvedValueOnce({ copiedImage: true })
      .mockResolvedValueOnce({
        copiedImage: false,
        feedback: { type: 'error', text: 'Cópia bloqueada.' },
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

    await act(async () => {
      await result.current.handleShareWhatsApp();
    });
    expect(result.current.shareModal).toEqual(preview);

    await act(async () => {
      await result.current.handleCopyModalImage();
    });
    expect(result.current.copiedImage).toBe(true);

    await act(async () => {
      await result.current.handleCopyModalImage();
    });
    expect(result.current.actionFeedback).toEqual({ type: 'error', text: 'Cópia bloqueada.' });

    act(() => {
      result.current.closeShareModal();
    });
    expect(result.current.shareModal).toBeNull();
    expect(result.current.copiedImage).toBe(false);
    expect(revokeSpy).toHaveBeenCalledWith('blob:preview-1');

    await act(async () => {
      await result.current.handleShareWhatsApp();
    });
    expect(result.current.actionFeedback).toEqual({
      type: 'error',
      text: 'Falha ao renderizar',
    });
    expect(result.current.sharingWhatsApp).toBe(false);
  });
});
